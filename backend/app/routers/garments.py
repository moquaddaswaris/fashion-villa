from datetime import datetime, timezone
import json
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.core.cache import app_cache
from app.core.constants import get_stage_index
from app.core.database import get_db
from app.core.security import require_roles
from app.models.models import Order, OrderGarment, ShopSettings, StageLog, User
from app.schemas.schemas import GarmentUpdate, StageUpdateInput
from app.services.audit import log_audit
from app.services.notifications import dispatch_email_task
from app.services.shop_settings import get_shop_settings_cached

router = APIRouter(prefix="/api/garments", tags=["Garments"])


def _as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


@router.get("")
def list_garments(
    stage: str = Query(default=""),
    tailorId: str = Query(default=""),
    delayed: bool = Query(default=False),
    current_user: User = Depends(require_roles("OWNER", "MANAGER", "CUTTING_MASTER", "TAILOR")),
    db: Session = Depends(get_db),
):
    query = (
        db.query(OrderGarment)
        .join(Order)
        .options(
            joinedload(OrderGarment.assigned_tailor),
            joinedload(OrderGarment.order).joinedload(Order.customer),
        )
        .filter(
            OrderGarment.is_archived == False,  # noqa: E712
            Order.is_archived == False,  # noqa: E712
            Order.status != "CANCELLED",
        )
    )
    if current_user.role == "TAILOR":
        query = query.filter(
            OrderGarment.assigned_tailor_id == current_user.id,
            OrderGarment.stage.in_(["STITCHING", "READY", "DELIVERED"]),
        )
    elif current_user.role == "CUTTING_MASTER":
        query = query.filter(
            OrderGarment.stage.in_(["ORDER_RECEIVED", "CUTTING"]),
            (OrderGarment.assigned_cutting_master_id == current_user.id)
            | OrderGarment.assigned_cutting_master_id.is_(None),
        )
    elif tailorId.strip():
        query = query.filter(OrderGarment.assigned_tailor_id == tailorId.strip())

    if stage.strip():
        query = query.filter(OrderGarment.stage == stage.strip())

    garments = query.order_by(OrderGarment.due_date.asc()).all()
    shop = get_shop_settings_cached(db)
    show_phone = (
        current_user.role not in ("TAILOR", "CUTTING_MASTER")
        or bool(shop.get("tailorCanViewCustomerPhone", True))
    )
    now = datetime.now(timezone.utc)
    today_start = datetime(now.year, now.month, now.day, tzinfo=timezone.utc)

    results = []
    for g in garments:
        is_delayed = g.stage != "DELIVERED" and _as_utc(g.due_date) < today_start
        if delayed and not is_delayed:
            continue
        results.append(
            {
                "id": g.id,
                "garmentCode": g.garment_code,
                "garmentType": g.garment_type,
                "title": g.title,
                "stage": g.stage,
                "dueDate": g.due_date.isoformat(),
                "isDelayed": is_delayed,
                "hasIssue": g.has_issue,
                "issueNote": g.issue_note,
                "reworkCount": g.rework_count,
                "designNotes": g.design_notes,
                "measurementSnapshotJson": g.measurement_snapshot_json,
                "assignedTailor": {"id": g.assigned_tailor.id, "name": g.assigned_tailor.name}
                if g.assigned_tailor
                else None,
                "order": {
                    "id": g.order.id,
                    "orderNumber": g.order.order_number,
                    "priority": g.order.priority,
                    "customerName": g.order.customer.name,
                    "customerPhone": g.order.customer.phone if show_phone else None,
                },
            }
        )
    return {"garments": results}


@router.patch("/{garment_id}/stage")
def update_garment_stage(
    garment_id: str,
    payload: StageUpdateInput,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_roles("OWNER", "MANAGER", "CUTTING_MASTER", "TAILOR")),
    db: Session = Depends(get_db),
):
    garment = (
        db.query(OrderGarment)
        .filter(OrderGarment.id == garment_id, OrderGarment.is_archived == False)  # noqa: E712
        .first()
    )
    if not garment:
        raise HTTPException(status_code=404, detail="Garment not found")

    if current_user.role == "TAILOR":
        if garment.assigned_tailor_id != current_user.id:
            raise HTTPException(status_code=403, detail="Tailors can only update garments assigned to them")
        if garment.stage in ("ORDER_RECEIVED", "CUTTING"):
            raise HTTPException(
                status_code=403,
                detail="Cutting Master must complete cutting before Tailor can work on this garment",
            )
        if payload.toStage in ("ORDER_RECEIVED", "CUTTING"):
            raise HTTPException(status_code=403, detail="Only Cutting Master or Manager can move a garment to Cutting")

    if current_user.role == "CUTTING_MASTER":
        if garment.assigned_cutting_master_id and garment.assigned_cutting_master_id != current_user.id:
            raise HTTPException(
                status_code=403,
                detail="This garment is assigned to another Cutting Master",
            )
        if (
            garment.stage not in ("ORDER_RECEIVED", "CUTTING", "STITCHING")
            and garment.assigned_tailor_id != current_user.id
        ):
            raise HTTPException(status_code=403, detail="Cutting Master handles garments in Order Received or Cutting")

    if current_user.role in ("TAILOR", "CUTTING_MASTER") and payload.toStage == "DELIVERED":
        raise HTTPException(status_code=403, detail="Only Manager or Owner can mark a garment Delivered")

    from_idx = get_stage_index(garment.stage)
    to_idx = get_stage_index(payload.toStage)
    is_rework = to_idx < from_idx

    if is_rework and (not payload.reworkReason or len(payload.reworkReason.strip()) < 3):
        raise HTTPException(
            status_code=400,
            detail="Rework requires a clear reason when moving a garment back a stage",
        )

    if payload.hasIssue and (not payload.issueNote or len(payload.issueNote.strip()) < 3):
        raise HTTPException(status_code=400, detail="Please describe the issue when flagging a garment")

    prev_stage = garment.stage
    garment.stage = payload.toStage
    if payload.hasIssue is not None:
        garment.has_issue = payload.hasIssue
        garment.issue_note = None if not payload.hasIssue else (payload.issueNote or garment.issue_note)
    elif payload.issueNote is not None:
        garment.issue_note = payload.issueNote

    if is_rework:
        garment.rework_count += 1

    db.add(
        StageLog(
            garment_id=garment.id,
            from_stage=prev_stage,
            to_stage=payload.toStage,
            changed_by_id=current_user.id,
            notes=payload.notes.strip() if payload.notes else None,
            is_rework=is_rework,
            rework_reason=payload.reworkReason.strip() if is_rework and payload.reworkReason else None,
        )
    )

    siblings = [g for g in garment.order.garments if not g.is_archived]
    if all(s.stage == "DELIVERED" for s in siblings):
        garment.order.status = "DELIVERED"
    elif all(s.stage in ("READY", "DELIVERED") for s in siblings):
        garment.order.status = "READY"
    else:
        garment.order.status = "IN_PROGRESS"

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="GARMENT_REWORK" if is_rework else "GARMENT_STAGE_UPDATE",
        entity_type="OrderGarment",
        entity_id=garment.id,
        summary=f"{garment.garment_code}: {prev_stage} -> {payload.toStage}",
        before={"stage": prev_stage},
        after={"stage": payload.toStage, "isRework": is_rework, "reworkReason": payload.reworkReason},
    )
    db.commit()
    app_cache.invalidate_prefix("dashboard:")
    app_cache.invalidate_prefix("reports:")

    if payload.toStage == "READY" and garment.order.customer.email:
        background_tasks.add_task(
            dispatch_email_task,
            garment.order.customer.email,
            "GARMENT_READY",
            f"Fashion Villa — {garment.title} is Ready ({garment.order.order_number})",
            f"Namaste {garment.order.customer.name},\n\nYour garment '{garment.title}' (Order {garment.order.order_number}) is READY for pickup at Fashion Villa.\n\nWarm regards,\nFashion Villa Atelier",
        )

    return {"garment": {"id": garment.id, "stage": garment.stage, "orderStatus": garment.order.status}}


@router.patch("/{garment_id}")
def update_garment_details(
    garment_id: str,
    payload: GarmentUpdate,
    current_user: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db),
):
    garment = db.query(OrderGarment).filter(OrderGarment.id == garment_id, OrderGarment.is_archived == False).first()  # noqa: E712
    if not garment:
        raise HTTPException(status_code=404, detail="Garment not found")

    if payload.title is not None:
        garment.title = payload.title.strip()
    if payload.garmentType is not None:
        garment.garment_type = payload.garmentType.strip().upper()
    if payload.designNotes is not None:
        garment.design_notes = payload.designNotes.strip() or None
    if payload.clothMeters is not None:
        try:
            snap = json.loads(garment.measurement_snapshot_json or "{}")
        except Exception:
            snap = {}
        snap["clothMeters"] = round(payload.clothMeters, 2)
        garment.measurement_snapshot_json = json.dumps(snap)
    if payload.pieceRateAmount is not None:
        garment.piece_rate_amount = round(payload.pieceRateAmount, 2)
    if payload.dueDate is not None:
        dt = datetime.fromisoformat(payload.dueDate.replace("Z", "+00:00"))
        garment.due_date = dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    if payload.assignedTailorId is not None:
        garment.assigned_tailor_id = payload.assignedTailorId or None

    if payload.stitchingCharge is not None:
        garment.stitching_charge = round(payload.stitchingCharge, 2)
        order = garment.order
        order.subtotal = round(sum(g.stitching_charge for g in order.garments if not g.is_archived), 2)
        shop = db.query(ShopSettings).filter(ShopSettings.id == "default").first()
        taxable = max(0.0, order.subtotal - order.discount_amount)
        tax_rate = ((shop.cgst_rate + shop.sgst_rate) / 100.0) if (shop and shop.gst_enabled) else 0.0
        order.tax_amount = round(taxable * tax_rate, 2)
        order.total_amount = round(taxable + order.tax_amount, 2)

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="UPDATE_GARMENT",
        entity_type="OrderGarment",
        entity_id=garment.id,
        summary=f"Owner updated garment {garment.garment_code} ({garment.title})",
    )
    db.commit()
    app_cache.invalidate_prefix("dashboard:")
    app_cache.invalidate_prefix("reports:")
    return {"id": garment.id, "title": garment.title, "stitchingCharge": garment.stitching_charge}


@router.patch("/{garment_id}/assign")
def assign_tailor(
    garment_id: str,
    body: dict,
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    garment = db.query(OrderGarment).filter(OrderGarment.id == garment_id).first()
    if not garment:
        raise HTTPException(status_code=404, detail="Garment not found")
    garment.assigned_tailor_id = body.get("assignedTailorId") or None
    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="ASSIGN_TAILOR",
        entity_type="OrderGarment",
        entity_id=garment.id,
        summary=f"Updated tailor assignment for {garment.garment_code}",
    )
    db.commit()
    app_cache.invalidate_prefix("dashboard:")
    app_cache.invalidate_prefix("reports:")
    return {"id": garment.id, "assignedTailorId": garment.assigned_tailor_id}
