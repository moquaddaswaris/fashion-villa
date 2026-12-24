from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends
from sqlalchemy import or_, text
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.cache import app_cache
from app.core.constants import GARMENT_STAGES, compute_ledger_summary
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import (
    Order,
    OrderGarment,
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
    today_key = today_start.strftime("%Y-%m-%d")
    cache_key = (
        f"dashboard:{current_user.role}:{current_user.id}:{today_key}"
        if current_user.role in ("TAILOR", "CUTTING_MASTER")
        else f"dashboard:owner:{today_key}"
    )
    cached = app_cache.get(cache_key)
    if cached is not None:
        return cached

    if current_user.role in ("TAILOR", "CUTTING_MASTER"):
        garment_query = (
            db.query(OrderGarment)
            .join(Order)
            .options(
                joinedload(OrderGarment.order).joinedload(Order.customer),
            )
            .filter(
                OrderGarment.is_archived == False,  # noqa: E712
                Order.is_archived == False,  # noqa: E712
                Order.status != "CANCELLED",
            )
        )
        if current_user.role == "CUTTING_MASTER":
            garment_query = garment_query.filter(
                OrderGarment.stage.in_(["ORDER_RECEIVED", "CUTTING"]),
                (OrderGarment.assigned_cutting_master_id == current_user.id)
                | OrderGarment.assigned_cutting_master_id.is_(None),
            )
        else:
            garment_query = garment_query.filter(
                OrderGarment.assigned_tailor_id == current_user.id,
                OrderGarment.stage.in_(["STITCHING", "READY", "DELIVERED"]),
            )

        my_garments = garment_query.order_by(OrderGarment.due_date.asc()).all()
        pending = [g for g in my_garments if g.stage not in ("READY", "DELIVERED")]
        completed = [g for g in my_garments if g.stage in ("READY", "DELIVERED")]
        delayed = [g for g in pending if _as_utc(g.due_date) < today_start]

        return app_cache.set(
            cache_key,
            {
                "role": current_user.role,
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
            },
            ttl_seconds=15.0,
        )

    # Query 1: Orders with customer, garments+tailors, and payments using selectinload (no cartesian row bloat)
    orders = (
        db.query(Order)
        .options(
            joinedload(Order.customer),
            selectinload(Order.payments),
            selectinload(Order.garments).joinedload(OrderGarment.assigned_tailor),
        )
        .filter(Order.is_archived == False, Order.status != "CANCELLED")  # noqa: E712
        .order_by(Order.created_at.desc())
        .all()
    )

    garments = [g for o in orders for g in o.garments if not g.is_archived]

    # Query 2: Aggregate KPI totals & counts in one single SQL round-trip
    agg = db.execute(
        text(
            """
            SELECT
              (SELECT COUNT(*) FROM customers WHERE is_archived = false) AS total_customers,
              (SELECT COUNT(*) FROM appointments WHERE status = 'PENDING') AS pending_appointments,
              (SELECT COUNT(*) FROM enquiries WHERE status = 'NEW') AS new_enquiries,
              (SELECT COALESCE(SUM(CASE WHEN entry_type='REFUND' THEN -amount WHEN entry_type='DISCOUNT_ADJUSTMENT' THEN 0 ELSE amount END), 0) FROM payment_ledger WHERE created_at >= :today_start AND method = 'CASH') AS today_cash,
              (SELECT COALESCE(SUM(CASE WHEN entry_type='REFUND' THEN -amount WHEN entry_type='DISCOUNT_ADJUSTMENT' THEN 0 ELSE amount END), 0) FROM payment_ledger WHERE created_at >= :today_start AND method = 'UPI') AS today_upi,
              (SELECT COALESCE(SUM(CASE WHEN entry_type='REFUND' THEN -amount WHEN entry_type='DISCOUNT_ADJUSTMENT' THEN 0 ELSE amount END), 0) FROM payment_ledger WHERE created_at >= :today_start AND method NOT IN ('CASH', 'UPI')) AS today_other,
              (SELECT COALESCE(SUM(amount), 0) FROM expenses WHERE is_archived = false AND expense_date >= :today_start) AS today_expenses,
              (SELECT COALESCE(SUM(amount), 0) FROM expenses WHERE is_archived = false AND expense_date >= :today_start AND method = 'CASH') AS today_cash_expenses
            """
        ),
        {"today_start": today_start},
    ).mappings().first()

    # Query 3: Active tailors & cutting masters
    tailors = (
        db.query(User)
        .filter(
            User.role.in_(["TAILOR", "CUTTING_MASTER"]),
            User.is_active == True,  # noqa: E712
            User.is_archived == False,  # noqa: E712
        )
        .order_by(User.role.asc(), User.name.asc())
        .all()
    )

    pending_balance_total = sum(
        compute_ledger_summary(o.total_amount, o.payments)["balanceDue"] for o in orders
    )

    today_cash = float(agg["today_cash"] or 0.0) if agg else 0.0
    today_upi = float(agg["today_upi"] or 0.0) if agg else 0.0
    today_other = float(agg["today_other"] or 0.0) if agg else 0.0
    today_expenses_total = round(float(agg["today_expenses"] or 0.0), 2) if agg else 0.0
    today_cash_expenses = round(float(agg["today_cash_expenses"] or 0.0), 2) if agg else 0.0
    total_customers = int(agg["total_customers"] or 0) if agg else 0
    pending_appointments = int(agg["pending_appointments"] or 0) if agg else 0
    new_enquiries = int(agg["new_enquiries"] or 0) if agg else 0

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

    return app_cache.set(
        cache_key,
        {
            "role": current_user.role,
            "counts": {
            "totalOrders": len(orders),
            "openOrders": len([o for o in orders if o.status != "DELIVERED"]),
            "totalCustomers": total_customers,
            "readyForDelivery": len(ready_garments),
            "delayedGarments": len(delayed_garments),
            "dueSoonCount": len(due_soon_garments),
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
        "upcomingAppointments": [],
        "openEnquiries": [],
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
                "role": t.role,
                "specialty": t.specialty,
                "activeCount": (
                    len([
                        g for g in active_garments
                        if g.stage in ("ORDER_RECEIVED", "CUTTING")
                        and g.assigned_cutting_master_id in (t.id, None)
                    ])
                    if t.role == "CUTTING_MASTER"
                    else len([g for g in active_garments if g.assigned_tailor_id == t.id and g.stage in ("STITCHING", "READY")])
                ),
                "delayedCount": (
                    len([
                        g for g in delayed_garments
                        if g.stage in ("ORDER_RECEIVED", "CUTTING")
                        and g.assigned_cutting_master_id in (t.id, None)
                    ])
                    if t.role == "CUTTING_MASTER"
                    else len([g for g in delayed_garments if g.assigned_tailor_id == t.id and g.stage in ("STITCHING", "READY")])
                ),
            }
            for t in tailors
        ],
        "recentAuditLogs": [],
        },
        ttl_seconds=15.0,
    )
