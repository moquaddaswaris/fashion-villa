import base64
import json
from datetime import datetime, timezone
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Response
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.constants import compute_ledger_summary, get_template
from app.core.database import get_db
from app.core.security import require_roles
from app.models.models import (
    Customer,
    FabricRecord,
    Order,
    OrderGarment,
    PaymentLedger,
    ShopSettings,
    StageLog,
    User,
)
from app.schemas.schemas import OrderCreate, OrderUpdate
from app.services.audit import log_audit
from app.services.notifications import dispatch_email_task
from app.services.numbering import generate_next_order_number, generate_next_receipt_number
from app.services.pdf_service import generate_order_qr_png_bytes, generate_order_slip_pdf

router = APIRouter(prefix="/api/orders", tags=["Orders"])


def _parse_dt(val: str) -> datetime:
    dt = datetime.fromisoformat(val.replace("Z", "+00:00"))
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


@router.get("")
def list_orders(
    q: str = Query(default=""),
    status: str = Query(default=""),
    current_user: User = Depends(require_roles("OWNER", "MANAGER", "TAILOR")),
    db: Session = Depends(get_db),
):
    if current_user.role == "TAILOR":
        orders = (
            db.query(Order)
            .join(OrderGarment)
            .filter(
                Order.is_archived == False,  # noqa: E712
                OrderGarment.assigned_tailor_id == current_user.id,
                OrderGarment.is_archived == False,  # noqa: E712
            )
            .distinct()
            .order_by(Order.due_date.asc())
            .all()
        )
        return {
            "orders": [
                {
                    "id": o.id,
                    "orderNumber": o.order_number,
                    "status": o.status,
                    "priority": o.priority,
                    "dueDate": o.due_date.isoformat(),
                    "customer": {"id": o.customer.id, "name": o.customer.name, "customerCode": o.customer.customer_code},
                    "garments": [
                        {
                            "id": g.id,
                            "garmentCode": g.garment_code,
                            "title": g.title,
                            "stage": g.stage,
                            "dueDate": g.due_date.isoformat(),
                        }
                        for g in o.garments
                        if g.assigned_tailor_id == current_user.id and not g.is_archived
                    ],
                }
                for o in orders
            ]
        }

    query = db.query(Order).join(Customer).filter(Order.is_archived == False)  # noqa: E712
    if status.strip():
        query = query.filter(Order.status == status.strip())
    term = q.strip()
    if term:
        query = query.filter(
            or_(
                Order.order_number.ilike(f"%{term}%"),
                Customer.name.ilike(f"%{term}%"),
                Customer.phone.ilike(f"%{term}%"),
            )
        )
    orders = query.order_by(Order.created_at.desc()).all()
    return {
        "orders": [
            {
                "id": o.id,
                "orderNumber": o.order_number,
                "status": o.status,
                "priority": o.priority,
                "orderDate": o.order_date.isoformat(),
                "dueDate": o.due_date.isoformat(),
                "subtotal": o.subtotal,
                "discountAmount": o.discount_amount,
                "taxAmount": o.tax_amount,
                "totalAmount": o.total_amount,
                "customer": {
                    "id": o.customer.id,
                    "customerCode": o.customer.customer_code,
                    "name": o.customer.name,
                    "phone": o.customer.phone,
                },
                "garments": [
                    {
                        "id": g.id,
                        "garmentCode": g.garment_code,
                        "garmentType": g.garment_type,
                        "title": g.title,
                        "stage": g.stage,
                        "dueDate": g.due_date.isoformat(),
                        "assignedTailor": {"id": g.assigned_tailor.id, "name": g.assigned_tailor.name}
                        if g.assigned_tailor
                        else None,
                    }
                    for g in o.garments
                    if not g.is_archived
                ],
                "fabricCount": len([f for f in o.fabrics if not f.is_archived]),
                "ledger": compute_ledger_summary(o.total_amount, o.payments),
            }
            for o in orders
        ]
    }


@router.post("", status_code=201)
def create_order(
    payload: OrderCreate,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    customer = (
        db.query(Customer)
        .filter(Customer.id == payload.customerId, Customer.is_archived == False)  # noqa: E712
        .first()
    )
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    shop = db.query(ShopSettings).filter(ShopSettings.id == "default").first()
    subtotal = sum(g.stitchingCharge for g in payload.garments)

    if payload.discountAmount > subtotal:
        raise HTTPException(status_code=400, detail="Discount cannot exceed subtotal")

    if current_user.role == "MANAGER" and subtotal > 0 and shop:
        pct = (payload.discountAmount / subtotal) * 100.0
        if pct > shop.manager_max_discount_pct:
            raise HTTPException(
                status_code=403,
                detail=f"Manager discount limit is {shop.manager_max_discount_pct}%. Ask the Owner to approve higher discounts.",
            )

    taxable = max(0.0, subtotal - payload.discountAmount)
    tax_rate = ((shop.cgst_rate + shop.sgst_rate) / 100.0) if (shop and shop.gst_enabled) else 0.0
    tax_amount = round(taxable * tax_rate, 2)
    total_amount = round(taxable + tax_amount, 2)

    order_number = generate_next_order_number(db)
    has_fabric = len(payload.fabrics) > 0

    order = Order(
        order_number=order_number,
        customer_id=customer.id,
        created_by_id=current_user.id,
        due_date=_parse_dt(payload.dueDate),
        priority=payload.priority,
        status="IN_PROGRESS",
        subtotal=round(subtotal, 2),
        discount_amount=round(payload.discountAmount, 2),
        discount_reason=payload.discountReason,
        tax_amount=tax_amount,
        total_amount=total_amount,
        notes=payload.notes,
    )
    db.add(order)
    db.flush()

    for idx, g in enumerate(payload.garments):
        tpl = get_template(g.garmentType)
        initial_stage = "ORDER_RECEIVED"
        snapshot = {
            "garmentType": g.garmentType,
            "templateLabel": tpl["en"],
            "unit": g.unit,
            "capturedAt": datetime.now(timezone.utc).isoformat(),
            "measurements": g.measurements,
        }
        garment = OrderGarment(
            order_id=order.id,
            garment_code=f"{order_number}-G{idx + 1}",
            garment_type=g.garmentType,
            title=g.title.strip(),
            assigned_tailor_id=g.assignedTailorId or None,
            source_profile_id=g.sourceProfileId or None,
            measurement_snapshot_json=json.dumps(snapshot),
            design_notes=g.designNotes,
            stitching_charge=round(g.stitchingCharge, 2),
            piece_rate_amount=round(g.pieceRateAmount, 2)
            if g.pieceRateAmount is not None
            else tpl["defaultPieceRate"],
            due_date=_parse_dt(g.dueDate),
            stage=initial_stage,
        )
        db.add(garment)
        db.flush()

        db.add(
            StageLog(
                garment_id=garment.id,
                from_stage=None,
                to_stage=initial_stage,
                changed_by_id=current_user.id,
                notes="Garment created with locked measurement snapshot",
            )
        )

    for f in payload.fabrics:
        db.add(
            FabricRecord(
                order_id=order.id,
                fabric_type=f.fabricType.strip(),
                color=f.color.strip(),
                meters_received=f.metersReceived,
                condition_notes=f.conditionNotes,
                customer_acknowledged=f.customerAcknowledged,
                acknowledged_at=datetime.now(timezone.utc) if f.customerAcknowledged else None,
                acknowledged_by_name=(f.acknowledgedByName or customer.name) if f.customerAcknowledged else None,
                recorded_by_id=current_user.id,
            )
        )

    if payload.advancePayment and payload.advancePayment.amount > 0:
        db.add(
            PaymentLedger(
                receipt_number=generate_next_receipt_number(db),
                order_id=order.id,
                entry_type="ADVANCE",
                method=payload.advancePayment.method,
                amount=round(payload.advancePayment.amount, 2),
                reference_no=payload.advancePayment.referenceNo,
                notes=payload.advancePayment.notes or "Advance at booking",
                recorded_by_id=current_user.id,
            )
        )

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="CREATE_ORDER",
        entity_type="Order",
        entity_id=order.id,
        summary=f"Created order {order_number} for {customer.name} ({len(payload.garments)} garments, INR {total_amount})",
        after={"orderNumber": order_number, "totalAmount": total_amount},
    )
    db.commit()

    if customer.email:
        background_tasks.add_task(
            dispatch_email_task,
            customer.email,
            "ORDER_CREATED",
            f"Fashion Villa Order {order_number} Confirmed",
            f"Namaste {customer.name},\n\nYour Fashion Villa order {order_number} ({len(payload.garments)} garments, Total INR {total_amount:,.2f}) is confirmed.\nTrack live progress: {settings.frontend_url}/track/{order_number}\n\nWarm regards,\nFashion Villa Atelier",
        )

    return {"order": {"id": order.id, "orderNumber": order.order_number, "totalAmount": order.total_amount}}


@router.get("/{order_id}")
def get_order_detail(
    order_id: str,
    current_user: User = Depends(require_roles("OWNER", "MANAGER", "TAILOR")),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id, Order.is_archived == False).first()  # noqa: E712
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    garments = [
        g
        for g in order.garments
        if not g.is_archived and (current_user.role != "TAILOR" or g.assigned_tailor_id == current_user.id)
    ]
    if current_user.role == "TAILOR" and not garments:
        raise HTTPException(status_code=403, detail="You are not assigned to any garments in this order")

    shop = db.query(ShopSettings).filter(ShopSettings.id == "default").first()
    track_url = f"{settings.frontend_url}/track/{order.order_number}"
    qr_bytes = generate_order_qr_png_bytes(track_url)
    qr_data_url = "data:image/png;base64," + base64.b64encode(qr_bytes).decode("ascii")

    return {
        "order": {
            "id": order.id,
            "orderNumber": order.order_number,
            "status": order.status,
            "priority": order.priority,
            "orderDate": order.order_date.isoformat(),
            "dueDate": order.due_date.isoformat(),
            "subtotal": order.subtotal,
            "discountAmount": order.discount_amount,
            "discountReason": order.discount_reason,
            "taxAmount": order.tax_amount,
            "totalAmount": order.total_amount,
            "notes": order.notes,
            "customer": {
                "id": order.customer.id,
                "customerCode": order.customer.customer_code,
                "name": order.customer.name,
                "phone": order.customer.phone,
                "address": order.customer.address,
            },
            "garments": [
                {
                    "id": g.id,
                    "garmentCode": g.garment_code,
                    "garmentType": g.garment_type,
                    "title": g.title,
                    "stage": g.stage,
                    "dueDate": g.due_date.isoformat(),
                    "stitchingCharge": g.stitching_charge,
                    "pieceRateAmount": g.piece_rate_amount,
                    "designNotes": g.design_notes,
                    "hasIssue": g.has_issue,
                    "issueNote": g.issue_note,
                    "reworkCount": g.rework_count,
                    "measurementSnapshotJson": g.measurement_snapshot_json,
                    "assignedTailor": {"id": g.assigned_tailor.id, "name": g.assigned_tailor.name}
                    if g.assigned_tailor
                    else None,
                    "stageLogs": [
                        {
                            "id": log.id,
                            "fromStage": log.from_stage,
                            "toStage": log.to_stage,
                            "changedByName": log.changed_by.name,
                            "notes": log.notes,
                            "isRework": log.is_rework,
                            "reworkReason": log.rework_reason,
                            "createdAt": log.created_at.isoformat(),
                        }
                        for log in g.stage_logs
                    ],
                }
                for g in garments
            ],
            "fabrics": [
                {
                    "id": f.id,
                    "fabricType": f.fabric_type,
                    "color": f.color,
                    "metersReceived": f.meters_received,
                    "metersUsed": f.meters_used,
                    "metersReturned": f.meters_returned,
                    "metersWasted": f.meters_wasted,
                    "conditionNotes": f.condition_notes,
                    "photoUrl": f.photo_url,
                    "customerAcknowledged": f.customer_acknowledged,
                    "acknowledgedByName": f.acknowledged_by_name,
                }
                for f in order.fabrics
                if not f.is_archived
            ],
            "payments": []
            if current_user.role == "TAILOR"
            else [
                {
                    "id": p.id,
                    "receiptNumber": p.receipt_number,
                    "entryType": p.entry_type,
                    "method": p.method,
                    "amount": p.amount,
                    "referenceNo": p.reference_no,
                    "notes": p.notes,
                    "recordedByName": p.recorded_by.name,
                    "createdAt": p.created_at.isoformat(),
                }
                for p in sorted(order.payments, key=lambda x: x.created_at, reverse=True)
            ],
            "ledger": None
            if current_user.role == "TAILOR"
            else compute_ledger_summary(order.total_amount, order.payments),
        },
        "qrDataUrl": qr_data_url,
        "trackUrl": track_url,
        "shop": {
            "shopName": shop.shop_name,
            "brandName": shop.brand_name,
            "tagline": shop.tagline,
            "phone": shop.phone,
            "address": shop.address,
            "gstEnabled": shop.gst_enabled,
            "gstin": shop.gstin,
            "cgstRate": shop.cgst_rate,
            "sgstRate": shop.sgst_rate,
        }
        if shop
        else None,
    }


@router.get("/{order_id}/slip.pdf")
def download_order_slip_pdf(
    order_id: str,
    _: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id, Order.is_archived == False).first()  # noqa: E712
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    shop = db.query(ShopSettings).filter(ShopSettings.id == "default").first()
    ledger = compute_ledger_summary(order.total_amount, order.payments)
    track_url = f"{settings.frontend_url}/track/{order.order_number}"

    pdf_bytes = generate_order_slip_pdf(order=order, shop=shop, ledger=ledger, track_url=track_url)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{order.order_number}-slip.pdf"'},
    )


@router.patch("/{order_id}")
def update_order(
    order_id: str,
    payload: OrderUpdate,
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id, Order.is_archived == False).first()  # noqa: E712
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if current_user.role != "OWNER" and (payload.discountAmount is not None or payload.status == "CANCELLED"):
        shop = db.query(ShopSettings).filter(ShopSettings.id == "default").first()
        if payload.discountAmount is not None and order.subtotal > 0 and shop:
            pct = (payload.discountAmount / order.subtotal) * 100.0
            if pct > shop.manager_max_discount_pct:
                raise HTTPException(status_code=403, detail="Exceeds manager discount cap; Owner approval required")

    before = {
        "dueDate": order.due_date.isoformat(),
        "priority": order.priority,
        "status": order.status,
        "discountAmount": order.discount_amount,
        "totalAmount": order.total_amount,
    }

    if payload.dueDate is not None:
        order.due_date = _parse_dt(payload.dueDate)
    if payload.priority is not None:
        order.priority = payload.priority
    if payload.status is not None:
        order.status = payload.status
    if payload.notes is not None:
        order.notes = payload.notes.strip() or None
    if payload.discountReason is not None:
        order.discount_reason = payload.discountReason.strip() or None
    if payload.discountAmount is not None:
        if payload.discountAmount > order.subtotal:
            raise HTTPException(status_code=400, detail="Discount cannot exceed subtotal")
        order.discount_amount = round(payload.discountAmount, 2)
        shop = db.query(ShopSettings).filter(ShopSettings.id == "default").first()
        taxable = max(0.0, order.subtotal - order.discount_amount)
        tax_rate = ((shop.cgst_rate + shop.sgst_rate) / 100.0) if (shop and shop.gst_enabled) else 0.0
        order.tax_amount = round(taxable * tax_rate, 2)
        order.total_amount = round(taxable + order.tax_amount, 2)

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="UPDATE_ORDER",
        entity_type="Order",
        entity_id=order.id,
        summary=f"Updated order {order.order_number} (Status: {order.status}, Total: INR {order.total_amount})",
        before=before,
        after={
            "dueDate": order.due_date.isoformat(),
            "priority": order.priority,
            "status": order.status,
            "discountAmount": order.discount_amount,
            "totalAmount": order.total_amount,
        },
    )
    db.commit()
    return {"id": order.id, "orderNumber": order.order_number, "totalAmount": order.total_amount}


@router.post("/{order_id}/archive")
def archive_order(
    order_id: str,
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    order.is_archived = True
    order.archived_at = datetime.now(timezone.utc)
    order.status = "CANCELLED"
    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="ARCHIVE_ORDER",
        entity_type="Order",
        entity_id=order.id,
        summary=f"Archived order {order.order_number}",
    )
    db.commit()
    return {"message": f"Order {order.order_number} archived"}
