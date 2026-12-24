from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.cache import app_cache
from app.core.constants import compute_ledger_summary
from app.core.database import get_db
from app.core.security import require_roles
from app.models.models import Expense, Order, OrderGarment, PaymentLedger, User
from app.services.export_service import generate_orders_csv, generate_orders_xlsx
from app.services.shop_settings import get_shop_settings_cached

router = APIRouter(prefix="/api/reports", tags=["Reports"])


def _ensure_reports_access(current_user: User, db: Session) -> None:
    if current_user.role == "MANAGER":
        shop = get_shop_settings_cached(db)
        if not shop.get("managerCanViewReports", True):
            raise HTTPException(status_code=403, detail="Owner has restricted Reports access for Managers")


def _as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


@router.get("/overview")
def get_reports_overview(
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    _ensure_reports_access(current_user, db)
    now = datetime.now(timezone.utc)
    today_start = datetime(now.year, now.month, now.day, tzinfo=timezone.utc)
    cache_key = f"reports:overview:{today_start.strftime('%Y-%m-%d')}"
    cached = app_cache.get(cache_key)
    if cached is not None:
        return cached

    week_start = today_start - timedelta(days=7)
    month_start = datetime(now.year, now.month, 1, tzinfo=timezone.utc)

    orders = (
        db.query(Order)
        .options(joinedload(Order.customer), selectinload(Order.payments))
        .filter(Order.is_archived == False, Order.status != "CANCELLED")  # noqa: E712
        .all()
    )
    garments = (
        db.query(OrderGarment)
        .join(Order)
        .filter(OrderGarment.is_archived == False, Order.is_archived == False, Order.status != "CANCELLED")  # noqa: E712
        .all()
    )
    payments = db.query(PaymentLedger).all()
    expenses = db.query(Expense).filter(Expense.is_archived == False).all()  # noqa: E712
    tailors = db.query(User).filter(User.role == "TAILOR", User.is_archived == False).all()  # noqa: E712

    def net_payments(items: list[PaymentLedger]) -> float:
        total = 0.0
        for p in items:
            if p.entry_type == "REFUND":
                total -= p.amount
            elif p.entry_type != "DISCOUNT_ADJUSTMENT":
                total += p.amount
        return round(total, 2)

    daily_rev = net_payments([p for p in payments if _as_utc(p.created_at) >= today_start])
    weekly_rev = net_payments([p for p in payments if _as_utc(p.created_at) >= week_start])
    monthly_rev = net_payments([p for p in payments if _as_utc(p.created_at) >= month_start])
    total_rev = net_payments(payments)

    monthly_exp = round(sum(e.amount for e in expenses if _as_utc(e.expense_date) >= month_start), 2)
    total_exp = round(sum(e.amount for e in expenses), 2)

    pending_balances = []
    for o in orders:
        ledger = compute_ledger_summary(o.total_amount, o.payments)
        if ledger["balanceDue"] > 0:
            pending_balances.append(
                {
                    "orderId": o.id,
                    "orderNumber": o.order_number,
                    "customerName": o.customer.name,
                    "customerPhone": o.customer.phone,
                    "dueDate": o.due_date.isoformat(),
                    "totalAmount": o.total_amount,
                    "netPaid": ledger["netPaid"],
                    "balanceDue": ledger["balanceDue"],
                }
            )

    pop_map: dict[str, dict] = {}
    for g in garments:
        item = pop_map.setdefault(g.garment_type, {"garmentType": g.garment_type, "count": 0, "revenue": 0.0})
        item["count"] += 1
        item["revenue"] = round(item["revenue"] + g.stitching_charge, 2)

    tailor_perf = []
    for t in tailors:
        tg = [g for g in garments if g.assigned_tailor_id == t.id]
        completed = [g for g in tg if g.stage in ("READY", "DELIVERED")]
        delayed = [g for g in tg if g.stage != "DELIVERED" and _as_utc(g.due_date) < today_start]
        tailor_perf.append(
            {
                "id": t.id,
                "name": t.name,
                "specialty": t.specialty,
                "totalAssigned": len(tg),
                "completed": len(completed),
                "delayed": len(delayed),
                "reworks": sum(g.rework_count for g in tg),
                "pieceEarnings": round(sum(g.piece_rate_amount for g in completed), 2),
            }
        )

    return app_cache.set(
        cache_key,
        {
            "revenue": {"daily": daily_rev, "weekly": weekly_rev, "monthly": monthly_rev, "total": total_rev},
            "expenses": {"monthly": monthly_exp, "total": total_exp},
            "profitEstimate": {
                "monthly": round(monthly_rev - monthly_exp, 2),
                "total": round(total_rev - total_exp, 2),
            },
            "ordersSummary": {
                "total": len(orders),
                "pending": len([o for o in orders if o.status in ("OPEN", "IN_PROGRESS")]),
                "ready": len([o for o in orders if o.status == "READY"]),
                "delivered": len([o for o in orders if o.status == "DELIVERED"]),
                "delayedGarments": len(
                    [g for g in garments if g.stage != "DELIVERED" and _as_utc(g.due_date) < today_start]
                ),
            },
            "pendingBalances": pending_balances,
            "popularGarments": sorted(pop_map.values(), key=lambda x: x["count"], reverse=True),
            "tailorPerformance": tailor_perf,
        },
        ttl_seconds=30.0,
    )


@router.get("/export/orders.xlsx")
def export_orders_xlsx(
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    _ensure_reports_access(current_user, db)
    orders = (
        db.query(Order)
        .options(
            joinedload(Order.customer),
            selectinload(Order.payments),
            selectinload(Order.garments),
        )
        .filter(Order.is_archived == False)  # noqa: E712
        .order_by(Order.created_at.desc())
        .all()
    )
    xlsx_bytes = generate_orders_xlsx(orders)
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="stitchvilla-orders.xlsx"'},
    )


@router.get("/export/orders.csv")
def export_orders_csv(
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    _ensure_reports_access(current_user, db)
    orders = (
        db.query(Order)
        .options(
            joinedload(Order.customer),
            selectinload(Order.payments),
            selectinload(Order.garments),
        )
        .filter(Order.is_archived == False)  # noqa: E712
        .order_by(Order.created_at.desc())
        .all()
    )
    csv_text = generate_orders_csv(orders)
    return Response(
        content=csv_text,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="stitchvilla-orders.csv"'},
    )
