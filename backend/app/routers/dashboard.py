from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.constants import GARMENT_STAGES, compute_ledger_summary
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import (
    Appointment,
    AuditLog,
    Customer,
    Enquiry,
    Expense,
    FabricRecord,
    Order,
    OrderGarment,
    PaymentLedger,
    User,
)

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
    today_expenses_rows = (
        db.query(Expense)
        .filter(Expense.is_archived == False, Expense.expense_date >= today_start)  # noqa: E712
        .all()
    )
    pending_appointments_rows = (
        db.query(Appointment)
        .filter(Appointment.status.in_(["PENDING", "CONFIRMED"]))
        .order_by(Appointment.created_at.desc())
        .all()
    )
    new_enquiries_rows = (
        db.query(Enquiry)
        .filter(Enquiry.status.in_(["NEW", "IN_PROGRESS"]))
        .order_by(Enquiry.created_at.desc())
        .all()
    )
    total_customers = db.query(Customer).filter(Customer.is_archived == False).count()  # noqa: E712
    pending_fabric_ack = (
        db.query(FabricRecord)
        .filter(FabricRecord.is_archived == False, FabricRecord.customer_acknowledged == False)  # noqa: E712
        .count()
    )
    tailors = (
        db.query(User)
        .filter(User.role == "TAILOR", User.is_active == True, User.is_archived == False)  # noqa: E712
        .all()
    )
    recent_audits = (
        db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(6).all()
        if current_user.role == "OWNER"
        else []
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

    today_expenses_total = round(sum(e.amount for e in today_expenses_rows), 2)
    today_cash_expenses = round(sum(e.amount for e in today_expenses_rows if e.method == "CASH"), 2)

    active_garments = [g for g in garments if g.stage != "DELIVERED"]
    delayed_garments = [g for g in active_garments if _as_utc(g.due_date) < today_start]
    soon_cutoff = today_start + timedelta(days=2)
    due_soon_garments = [
        g
        for g in active_garments
        if today_start <= _as_utc(g.due_date) <= soon_cutoff and g.stage != "READY"
    ]
    ready_garments = [g for g in garments if g.stage == "READY"]
    issue_garments = [g for g in active_garments if g.has_issue]

    stage_counts = {st: 0 for st in GARMENT_STAGES}
    for g in garments:
        if g.stage in stage_counts:
            stage_counts[g.stage] += 1

    return {
        "role": current_user.role,
        "counts": {
            "totalOrders": len(orders),
            "openOrders": len([o for o in orders if o.status != "DELIVERED"]),
            "totalCustomers": total_customers,
            "readyForDelivery": len(ready_garments),
            "delayedGarments": len(delayed_garments),
            "dueSoonCount": len(due_soon_garments),
            "issueGarments": len(issue_garments),
            "pendingFabricAck": pending_fabric_ack,
            "pendingAppointments": len([a for a in pending_appointments_rows if a.status == "PENDING"]),
            "newEnquiries": len([e for e in new_enquiries_rows if e.status == "NEW"]),
            "pendingBalanceTotal": round(pending_balance_total, 2),
        },
        "todayCollection": {
            "cash": round(today_cash, 2),
            "upi": round(today_upi, 2),
            "other": round(today_other, 2),
            "total": round(today_cash + today_upi + today_other, 2),
            "expenses": today_expenses_total,
            "cashInDrawer": round(today_cash - today_cash_expenses, 2),
        },
        "stagePipeline": [
            {"stage": st, "count": stage_counts[st]} for st in GARMENT_STAGES
        ],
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
        "dueSoonGarments": [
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
            for g in due_soon_garments[:6]
        ],
        "upcomingAppointments": [
            {
                "id": a.id,
                "customerName": a.customer_name,
                "phone": a.phone,
                "preferredDate": a.preferred_date,
                "preferredSlot": a.preferred_slot,
                "serviceType": a.service_type,
                "status": a.status,
            }
            for a in pending_appointments_rows[:4]
        ],
        "openEnquiries": [
            {
                "id": e.id,
                "name": e.name,
                "phone": e.phone,
                "subject": e.subject,
                "status": e.status,
            }
            for e in new_enquiries_rows[:4]
        ],
        "recentOrders": [
            {
                "id": o.id,
                "orderNumber": o.order_number,
                "status": o.status,
                "priority": o.priority,
                "dueDate": o.due_date.isoformat(),
                "totalAmount": o.total_amount,
                "garmentCount": len([g for g in o.garments if not g.is_archived]),
                "customer": {"id": o.customer.id, "name": o.customer.name, "phone": o.customer.phone},
                "ledger": compute_ledger_summary(o.total_amount, o.payments),
            }
            for o in orders[:8]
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
        "recentAuditLogs": [
            {
                "id": log.id,
                "action": log.action,
                "summary": log.summary,
                "actorName": log.actor.name,
                "createdAt": log.created_at.isoformat(),
            }
            for log in recent_audits
        ],
    }
