from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, selectinload

from app.core.cache import app_cache
from app.core.constants import compute_ledger_summary
from app.core.database import get_db
from app.core.phone import phone_lookup_variants, validate_indian_phone
from app.core.security import require_roles
from app.models.models import Customer, MeasurementProfile, Order, User
from app.schemas.schemas import CustomerCreate, CustomerUpdate
from app.services.audit import log_audit
from app.services.numbering import generate_next_customer_code

router = APIRouter(prefix="/api/customers", tags=["Customers"])


def _serialize_customer(c: Customer) -> dict:
    return {
        "id": c.id,
        "customerCode": c.customer_code,
        "name": c.name,
        "phone": c.phone,
        "email": c.email,
        "alternatePhone": c.alternate_phone,
        "address": c.address,
        "notes": c.notes,
        "isArchived": c.is_archived,
        "createdAt": c.created_at.isoformat(),
        "orderCount": len([o for o in c.orders if not o.is_archived]),
        "measurementCount": len(c.measurements),
    }


@router.get("")
def list_customers(
    q: str = Query(default=""),
    archived: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    base_filter = []
    if not archived:
        base_filter.append(Customer.is_archived == False)  # noqa: E712
    term = q.strip()
    if term:
        base_filter.append(
            or_(
                Customer.name.ilike(f"%{term}%"),
                Customer.phone.ilike(f"%{term}%"),
                Customer.customer_code.ilike(f"%{term}%"),
            )
        )

    total = db.query(func.count(Customer.id)).filter(*base_filter).scalar() or 0

    order_cnt_sq = (
        db.query(Order.customer_id, func.count(Order.id).label("cnt"))
        .filter(Order.is_archived == False)  # noqa: E712
        .group_by(Order.customer_id)
        .subquery()
    )
    meas_cnt_sq = (
        db.query(MeasurementProfile.customer_id, func.count(MeasurementProfile.id).label("cnt"))
        .group_by(MeasurementProfile.customer_id)
        .subquery()
    )

    query = (
        db.query(
            Customer,
            func.coalesce(order_cnt_sq.c.cnt, 0),
            func.coalesce(meas_cnt_sq.c.cnt, 0),
        )
        .outerjoin(order_cnt_sq, Customer.id == order_cnt_sq.c.customer_id)
        .outerjoin(meas_cnt_sq, Customer.id == meas_cnt_sq.c.customer_id)
        .filter(*base_filter)
    )
    rows = (
        query.order_by(Customer.created_at.desc())
        .offset((page - 1) * pageSize)
        .limit(pageSize)
        .all()
    )
    return {
        "customers": [
            {
                "id": c.id,
                "customerCode": c.customer_code,
                "name": c.name,
                "phone": c.phone,
                "email": c.email,
                "alternatePhone": c.alternate_phone,
                "address": c.address,
                "notes": c.notes,
                "isArchived": c.is_archived,
                "createdAt": c.created_at.isoformat(),
                "orderCount": int(ord_cnt),
                "measurementCount": int(meas_cnt),
            }
            for c, ord_cnt, meas_cnt in rows
        ],
        "total": total,
        "page": page,
        "pageSize": pageSize,
        "totalPages": max(1, (total + pageSize - 1) // pageSize),
    }


@router.post("", status_code=201)
def create_customer(
    payload: CustomerCreate,
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    phone = validate_indian_phone(payload.phone)
    if db.query(Customer).filter(Customer.phone.in_(phone_lookup_variants(phone))).first():
        raise HTTPException(status_code=409, detail=f"Customer already registered with phone {phone}")

    customer = Customer(
        customer_code=generate_next_customer_code(db),
        name=payload.name.strip(),
        phone=phone,
        email=payload.email.strip().lower() if payload.email else None,
        alternate_phone=payload.alternatePhone.strip() if payload.alternatePhone else None,
        address=payload.address.strip() if payload.address else None,
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(customer)
    db.flush()

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="CREATE_CUSTOMER",
        entity_type="Customer",
        entity_id=customer.id,
        summary=f"Registered customer {customer.name} ({customer.customer_code})",
        after={"name": customer.name, "phone": customer.phone},
    )
    db.commit()
    db.refresh(customer)
    app_cache.invalidate_prefix("dashboard:")
    return {"customer": _serialize_customer(customer)}


@router.get("/by-phone")
def lookup_customer_by_phone(
    phone: str = Query(min_length=4),
    _: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    raw = phone.strip()
    digits = "".join(ch for ch in raw if ch.isdigit())
    candidates = [raw]
    if digits and digits != raw:
        candidates.append(digits)
    if len(digits) > 10:
        candidates.append(digits[-10:])

    c = (
        db.query(Customer)
        .options(selectinload(Customer.measurements))
        .filter(Customer.phone.in_(candidates), Customer.is_archived == False)  # noqa: E712
        .first()
    )
    if not c:
        return {"found": False, "customer": None, "profiles": []}

    latest_profiles = sorted(
        [m for m in c.measurements if m.is_latest],
        key=lambda m: (m.garment_type, -m.version),
    )
    return {
        "found": True,
        "customer": {
            "id": c.id,
            "customerCode": c.customer_code,
            "name": c.name,
            "phone": c.phone,
            "email": c.email,
            "address": c.address,
        },
        "profiles": [
            {
                "id": m.id,
                "garmentType": m.garment_type,
                "label": m.label,
                "version": m.version,
                "unit": m.unit,
                "measurementsJson": m.measurements_json,
                "isLatest": m.is_latest,
            }
            for m in latest_profiles
        ],
    }


@router.get("/{customer_id}")
def get_customer_detail(
    customer_id: str,
    _: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    c = db.query(Customer).filter(Customer.id == customer_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Customer not found")

    measurements = sorted(
        c.measurements,
        key=lambda m: (m.garment_type, -m.version),
    )
    orders = sorted([o for o in c.orders if not o.is_archived], key=lambda o: o.created_at, reverse=True)

    return {
        "customer": {
            **_serialize_customer(c),
            "measurements": [
                {
                    "id": m.id,
                    "garmentType": m.garment_type,
                    "label": m.label,
                    "version": m.version,
                    "unit": m.unit,
                    "measurementsJson": m.measurements_json,
                    "notes": m.notes,
                    "isLatest": m.is_latest,
                    "recordedByName": m.recorded_by.name if m.recorded_by else None,
                    "createdAt": m.created_at.isoformat(),
                }
                for m in measurements
            ],
            "orders": [
                {
                    "id": o.id,
                    "orderNumber": o.order_number,
                    "status": o.status,
                    "dueDate": o.due_date.isoformat(),
                    "totalAmount": o.total_amount,
                    "ledger": compute_ledger_summary(o.total_amount, o.payments),
                    "garments": [
                        {
                            "id": g.id,
                            "garmentCode": g.garment_code,
                            "title": g.title,
                            "stage": g.stage,
                        }
                        for g in o.garments
                        if not g.is_archived
                    ],
                }
                for o in orders
            ],
        }
    }


@router.patch("/{customer_id}")
def update_customer(
    customer_id: str,
    payload: CustomerUpdate,
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    c = db.query(Customer).filter(Customer.id == customer_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Customer not found")

    before = {"name": c.name, "phone": c.phone, "address": c.address}
    if payload.name is not None:
        c.name = payload.name.strip()
    if payload.phone is not None:
        c.phone = payload.phone.strip()
    if payload.email is not None:
        c.email = payload.email.strip().lower() or None
    if payload.alternatePhone is not None:
        c.alternate_phone = payload.alternatePhone.strip() or None
    if payload.address is not None:
        c.address = payload.address.strip() or None
    if payload.notes is not None:
        c.notes = payload.notes.strip() or None

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="UPDATE_CUSTOMER",
        entity_type="Customer",
        entity_id=c.id,
        summary=f"Updated customer {c.name}",
        before=before,
        after={"name": c.name, "phone": c.phone, "address": c.address},
    )
    db.commit()
    return {"customer": _serialize_customer(c)}


@router.post("/{customer_id}/archive")
def archive_customer(
    customer_id: str,
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    c = db.query(Customer).filter(Customer.id == customer_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Customer not found")

    c.is_archived = True
    c.archived_at = datetime.now(timezone.utc)
    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="ARCHIVE_CUSTOMER",
        entity_type="Customer",
        entity_id=c.id,
        summary=f"Archived customer {c.name} ({c.customer_code})",
    )
    db.commit()
    return {"customer": _serialize_customer(c)}
