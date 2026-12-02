from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.constants import compute_ledger_summary
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import Appointment, Enquiry, Order, OrderGarment, PaymentLedger, User

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


def _start_of_today() -> datetime:
    now = datetime.now(timezone.utc)
    return datetime(now.year, now.month, now.day, tzinfo=timezone.utc)


def _as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


@router.get("/summary")
def get_dashboard_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    today_start = _start_of_today()

    if current_user.role == "TAILOR":
        my_garments = (
            db.query(OrderGarment)
            .join(Order)
            .filter(
                OrderGarment.assigned_tailor_id == current_user.id,
                OrderGarment.is_archived == False,  # noqa: E712
                Order.is_archived == False,  # noqa: E712
                Order.status != "CANCELLED",
            )
            .order_by(OrderGarment.due_date.asc())
            .all()
        )
        pending = [g for g in my_garments if g.stage not in ("READY", "DELIVERED")]
        completed = [g for g in my_garments if g.stage in ("READY", "DELIVERED")]
        delayed = [g for g in pending if _as_utc(g.due_date) < today_start]

        return {
            "role": "TAILOR",
            "counts": {
                "assignedActive": len(pending),
                "delayed": len(delayed),
                "completed": len(completed),
                "reworkCount": sum(g.rework_count for g in my_garments),
            },
            "tasks": [
                {
                    "id": g.id,
                    "garmentCode": g.garment_code,
                    "garmentType": g.garment_type,
                    "title": g.title,
                    "stage": g.stage,
                    "dueDate": g.due_date.isoformat(),
                    "isDelayed": g.stage != "DELIVERED" and _as_utc(g.due_date) < today_start,
                    "hasIssue": g.has_issue,
                    "issueNote": g.issue_note,
                    "designNotes": g.design_notes,
                    "measurementSnapshotJson": g.measurement_snapshot_json,
                    "order": {
                        "id": g.order.id,
                        "orderNumber": g.order.order_number,
                        "priority": g.order.priority,
                        "customerName": g.order.customer.name,
                    },
                }
                for g in my_garments
            ],
        }

    orders = (
        db.query(Order)
        .filter(Order.is_archived == False, Order.status != "CANCELLED")  # noqa: E712
        .order_by(Order.created_at.desc())
        .all()
    )
    garments = (
        db.query(OrderGarment)
        .join(Order)
        .filter(
            OrderGarment.is_archived == False,  # noqa: E712
            Order.is_archived == False,  # noqa: E712
            Order.status != "CANCELLED",
        )
        .all()
    )
    today_payments = db.query(PaymentLedger).filter(PaymentLedger.created_at >= today_start).all()
    pending_appointments = db.query(Appointment).filter(Appointment.status == "PENDING").count()
    new_enquiries = db.query(Enquiry).filter(Enquiry.status == "NEW").count()
    tailors = (
        db.query(User)
        .filter(User.role == "TAILOR", User.is_active == True, User.is_archived == False)  # noqa: E712
        .all()
    )

    pending_balance_total = sum(
        compute_ledger_summary(o.total_amount, o.payments)["balanceDue"] for o in orders
    )

    today_cash = today_upi = today_other = 0.0
    for p in today_payments:
        sign = -1 if p.entry_type == "REFUND" else 0 if p.entry_type == "DISCOUNT_ADJUSTMENT" else 1
        if p.method == "CASH":
            today_cash += sign * p.amount
        elif p.method == "UPI":
            today_upi += sign * p.amount
        else:
            today_other += sign * p.amount

    active_garments = [g for g in garments if g.stage != "DELIVERED"]
    delayed_garments = [g for g in active_garments if _as_utc(g.due_date) < today_start]
    ready_garments = [g for g in garments if g.stage == "READY"]
    issue_garments = [g for g in active_garments if g.has_issue]

    return {
        "role": current_user.role,
        "counts": {
            "totalOrders": len(orders),
            "openOrders": len([o for o in orders if o.status != "DELIVERED"]),
            "readyForDelivery": len(ready_garments),
            "delayedGarments": len(delayed_garments),
            "issueGarments": len(issue_garments),
            "pendingAppointments": pending_appointments,
            "newEnquiries": new_enquiries,
            "pendingBalanceTotal": round(pending_balance_total, 2),
        },
        "todayCollection": {
            "cash": round(today_cash, 2),
            "upi": round(today_upi, 2),
            "other": round(today_other, 2),
            "total": round(today_cash + today_upi + today_other, 2),
        },
        "delayedGarments": [
            {
                "id": g.id,
                "garmentCode": g.garment_code,
                "title": g.title,
                "stage": g.stage,
                "dueDate": g.due_date.isoformat(),
                "assignedTailorName": g.assigned_tailor.name if g.assigned_tailor else "Unassigned",
                "orderId": g.order.id,
                "orderNumber": g.order.order_number,
                "customerName": g.order.customer.name,
            }
            for g in delayed_garments[:8]
        ],
        "recentOrders": [
            {
                "id": o.id,
                "orderNumber": o.order_number,
                "status": o.status,
                "priority": o.priority,
                "dueDate": o.due_date.isoformat(),
                "totalAmount": o.total_amount,
                "customer": {"id": o.customer.id, "name": o.customer.name, "phone": o.customer.phone},
                "ledger": compute_ledger_summary(o.total_amount, o.payments),
            }
            for o in orders[:6]
        ],
        "tailorWorkload": [
            {
                "id": t.id,
                "name": t.name,
                "specialty": t.specialty,
                "activeCount": len([g for g in active_garments if g.assigned_tailor_id == t.id]),
                "delayedCount": len([g for g in delayed_garments if g.assigned_tailor_id == t.id]),
            }
            for t in tailors
        ],
    }
