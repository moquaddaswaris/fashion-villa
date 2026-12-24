from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.core.cache import app_cache
from app.core.database import get_db
from app.core.security import require_roles
from app.models.models import Expense, User
from app.schemas.schemas import ExpenseCreate, ExpenseUpdate
from app.services.audit import log_audit

router = APIRouter(prefix="/api/expenses", tags=["Expenses"])


@router.get("")
def list_expenses(
    _: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    expenses = (
        db.query(Expense)
        .options(joinedload(Expense.recorded_by))
        .filter(Expense.is_archived == False)  # noqa: E712
        .order_by(Expense.expense_date.desc())
        .all()
    )
    return {
        "expenses": [
            {
                "id": e.id,
                "category": e.category,
                "description": e.description,
                "amount": e.amount,
                "method": e.method,
                "expenseDate": e.expense_date.isoformat(),
                "recordedByName": e.recorded_by.name,
            }
            for e in expenses
        ]
    }


@router.post("", status_code=201)
def create_expense(
    payload: ExpenseCreate,
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    dt = (
        datetime.fromisoformat(payload.expenseDate.replace("Z", "+00:00"))
        if payload.expenseDate
        else datetime.now(timezone.utc)
    )
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)

    exp = Expense(
        category=payload.category,
        description=payload.description.strip(),
        amount=round(payload.amount, 2),
        method=payload.method,
        expense_date=dt,
        recorded_by_id=current_user.id,
    )
    db.add(exp)
    db.flush()

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="CREATE_EXPENSE",
        entity_type="Expense",
        entity_id=exp.id,
        summary=f"Recorded INR {exp.amount} expense ({exp.category}): {exp.description}",
    )
    db.commit()
    app_cache.invalidate_prefix("dashboard:")
    app_cache.invalidate_prefix("reports:")
    return {"id": exp.id}


@router.patch("/{expense_id}")
def update_expense(
    expense_id: str,
    payload: ExpenseUpdate,
    current_user: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db),
):
    exp = db.query(Expense).filter(Expense.id == expense_id, Expense.is_archived == False).first()  # noqa: E712
    if not exp:
        raise HTTPException(status_code=404, detail="Expense not found")

    if payload.category is not None:
        exp.category = payload.category
    if payload.description is not None:
        exp.description = payload.description.strip()
    if payload.amount is not None:
        exp.amount = round(payload.amount, 2)
    if payload.method is not None:
        exp.method = payload.method

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="UPDATE_EXPENSE",
        entity_type="Expense",
        entity_id=exp.id,
        summary=f"Updated expense '{exp.description}' to INR {exp.amount}",
    )
    db.commit()
    app_cache.invalidate_prefix("dashboard:")
    app_cache.invalidate_prefix("reports:")
    return {"id": exp.id}


@router.post("/{expense_id}/archive")
def archive_expense(
    expense_id: str,
    _: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db),
):
    exp = db.query(Expense).filter(Expense.id == expense_id).first()
    if not exp:
        raise HTTPException(status_code=404, detail="Expense not found")
    exp.is_archived = True
    exp.archived_at = datetime.now(timezone.utc)
    db.commit()
    app_cache.invalidate_prefix("dashboard:")
    app_cache.invalidate_prefix("reports:")
    return {"id": exp.id, "isArchived": True}
