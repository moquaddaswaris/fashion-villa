from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload

from app.core.cache import app_cache
from app.core.constants import compute_ledger_summary
from app.core.database import get_db
from app.core.security import require_roles
from app.models.models import Order, PaymentLedger, ShopSettings, User
from app.schemas.schemas import PaymentCreate
from app.services.audit import log_audit
from app.services.notifications import dispatch_email_task
from app.services.numbering import generate_next_receipt_number

router = APIRouter(prefix="/api/payments", tags=["Payments"])


@router.get("")
def list_payments(
    days: int = Query(default=30, ge=1, le=365),
    _: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    since = now - timedelta(days=days)
    today_start = datetime(now.year, now.month, now.day, tzinfo=timezone.utc)

    entries = (
        db.query(PaymentLedger)
        .options(
            joinedload(PaymentLedger.order).joinedload(Order.customer),
            joinedload(PaymentLedger.recorded_by),
        )
        .filter(PaymentLedger.created_at >= since)
        .order_by(PaymentLedger.created_at.desc())
        .all()
    )

    today_cash = today_upi = today_other = today_refunds = 0.0
    for e in entries:
        created = e.created_at.replace(tzinfo=timezone.utc) if e.created_at.tzinfo is None else e.created_at
        if created >= today_start:
            if e.entry_type == "REFUND":
                today_refunds += e.amount
                if e.method == "CASH":
                    today_cash -= e.amount
                elif e.method == "UPI":
                    today_upi -= e.amount
                else:
                    today_other -= e.amount
            elif e.entry_type != "DISCOUNT_ADJUSTMENT":
                if e.method == "CASH":
                    today_cash += e.amount
                elif e.method == "UPI":
                    today_upi += e.amount
                else:
                    today_other += e.amount

    return {
        "entries": [
            {
                "id": e.id,
                "receiptNumber": e.receipt_number,
                "orderId": e.order_id,
                "orderNumber": e.order.order_number,
                "customerName": e.order.customer.name,
                "entryType": e.entry_type,
                "method": e.method,
                "amount": e.amount,
                "referenceNo": e.reference_no,
                "notes": e.notes,
                "recordedByName": e.recorded_by.name,
                "createdAt": e.created_at.isoformat(),
            }
            for e in entries
        ],
        "todaySummary": {
            "cash": round(today_cash, 2),
            "upi": round(today_upi, 2),
            "other": round(today_other, 2),
            "refunds": round(today_refunds, 2),
            "netTotal": round(today_cash + today_upi + today_other, 2),
        },
    }


@router.post("", status_code=201)
def record_payment(
    payload: PaymentCreate,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    """Append-only payment/refund ledger: corrections are ALWAYS new records, never edits."""
    order = db.query(Order).filter(Order.id == payload.orderId, Order.is_archived == False).first()  # noqa: E712
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    shop = db.query(ShopSettings).filter(ShopSettings.id == "default").first()
    ledger = compute_ledger_summary(order.total_amount, order.payments)

    if payload.entryType == "REFUND":
        if payload.amount > ledger["netPaid"]:
            raise HTTPException(status_code=400, detail=f"Refund exceeds net paid (INR {ledger['netPaid']})")
        if current_user.role == "MANAGER" and shop and payload.amount > shop.manager_max_refund_amt:
            raise HTTPException(
                status_code=403,
                detail=f"Manager refund limit is INR {shop.manager_max_refund_amt}. Owner approval required.",
            )

    entry = PaymentLedger(
        receipt_number=generate_next_receipt_number(db),
        order_id=order.id,
        entry_type=payload.entryType,
        method=payload.method,
        amount=round(payload.amount, 2),
        reference_no=payload.referenceNo.strip() if payload.referenceNo else None,
        notes=payload.notes.strip() if payload.notes else None,
        recorded_by_id=current_user.id,
        approved_by_id=current_user.id if current_user.role == "OWNER" else None,
    )
    db.add(entry)
    db.flush()

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="RECORD_REFUND" if payload.entryType == "REFUND" else "RECORD_PAYMENT",
        entity_type="PaymentLedger",
        entity_id=entry.id,
        summary=f"{payload.entryType} of INR {entry.amount} via {entry.method} for {order.order_number} ({entry.receipt_number})",
    )
    db.commit()
    app_cache.invalidate_prefix("dashboard:")
    app_cache.invalidate_prefix("reports:")

    if order.customer.email:
        background_tasks.add_task(
            dispatch_email_task,
            order.customer.email,
            "PAYMENT_RECEIPT",
            f"Fashion Villa Receipt {entry.receipt_number} — {order.order_number}",
            f"Namaste {order.customer.name},\n\nReceipt {entry.receipt_number}: {entry.entry_type} INR {entry.amount:.0f} ({entry.method}) recorded for Order {order.order_number}.\n\nWarm regards,\nFashion Villa Atelier",
        )

    return {"id": entry.id, "receiptNumber": entry.receipt_number}
