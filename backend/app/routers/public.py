import re
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.cache import app_cache
from app.core.constants import MEASUREMENT_TEMPLATES, STAGE_META, compute_ledger_summary
from app.core.database import get_db
from app.models.models import Appointment, Customer, Enquiry, Order, ShopSettings
from app.schemas.schemas import PublicAppointmentCreate, PublicEnquiryCreate
from app.services.notifications import dispatch_email_task
from app.services.shop_settings import get_shop_settings_cached

router = APIRouter(prefix="/api/public", tags=["Public"])


@router.get("/info")
def get_public_info(response: Response, db: Session = Depends(get_db)):
    response.headers["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
    cached = app_cache.get("public:info")
    if cached is not None:
        return cached

    shop = get_shop_settings_cached(db)
    payload = {
        "shop": {
            "shopName": shop["shopName"],
            "brandName": shop["brandName"],
            "tagline": shop["tagline"],
            "phone": shop["phone"],
            "email": shop["email"],
            "address": shop["address"],
            "hoursJson": shop["hoursJson"],
            "appointmentsOpen": shop["appointmentsOpen"],
            "showCataloguePrices": shop["showCataloguePrices"],
            "announcementBanner": shop["announcementBanner"],
        },
        "services": [
            {
                "garmentType": t["garmentType"],
                "en": t["en"],
                "hi": t["hi"],
                "startingAt": t["defaultPrice"],
            }
            for t in MEASUREMENT_TEMPLATES
            if t["garmentType"] != "CUSTOM"
        ],
    }
    return app_cache.set("public:info", payload, ttl_seconds=300.0)


@router.post("/appointments", status_code=201)
def create_public_appointment(
    payload: PublicAppointmentCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    shop = get_shop_settings_cached(db)
    if not shop.get("appointmentsOpen", True):
        raise HTTPException(
            status_code=403,
            detail="Online appointment booking is currently paused. Please call the studio directly.",
        )
    phone = payload.phone.strip()
    existing_customer = (
        db.query(Customer).filter(Customer.phone == phone, Customer.is_archived == False).first()  # noqa: E712
    )
    appt = Appointment(
        customer_name=payload.customerName.strip(),
        phone=phone,
        email=payload.email.strip() if payload.email else None,
        preferred_date=payload.preferredDate,
        preferred_slot=payload.preferredSlot,
        service_type=payload.serviceType,
        notes=payload.notes.strip() if payload.notes else None,
        linked_customer_id=existing_customer.id if existing_customer else None,
    )
    db.add(appt)
    db.commit()
    db.refresh(appt)
    app_cache.invalidate_prefix("dashboard:")

    if appt.email:
        background_tasks.add_task(
            dispatch_email_task,
            appt.email,
            "APPOINTMENT_REQUESTED",
            "Fashion Villa — Fitting Appointment Request Received",
            f"Namaste {appt.customer_name},\n\nFashion Villa received your fitting appointment request for {appt.preferred_date} ({appt.preferred_slot}).\nWe will confirm your slot shortly.\n\nWarm regards,\nFashion Villa Atelier",
        )

    return {"id": appt.id, "message": "Appointment request received by Fashion Villa"}


@router.post("/enquiries", status_code=201)
def create_public_enquiry(
    payload: PublicEnquiryCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    phone = payload.phone.strip()
    existing_customer = (
        db.query(Customer).filter(Customer.phone == phone, Customer.is_archived == False).first()  # noqa: E712
    )
    enq = Enquiry(
        name=payload.name.strip(),
        phone=phone,
        email=payload.email.strip() if payload.email else None,
        subject=payload.subject.strip(),
        message=payload.message.strip(),
        linked_customer_id=existing_customer.id if existing_customer else None,
    )
    db.add(enq)
    db.commit()
    db.refresh(enq)
    app_cache.invalidate_prefix("dashboard:")

    if enq.email:
        background_tasks.add_task(
            dispatch_email_task,
            enq.email,
            "ENQUIRY_RECEIVED",
            f"Fashion Villa — Enquiry Received: {enq.subject}",
            f"Namaste {enq.name},\n\nThank you for contacting Fashion Villa. Our desk has received your enquiry and will reply shortly.\n\nWarm regards,\nFashion Villa Atelier",
        )

    return {"id": enq.id, "message": "Enquiry sent to Fashion Villa desk"}


@router.get("/track/{order_number}")
def track_order(
    order_number: str,
    phoneLast4: str = Query(default=""),
    db: Session = Depends(get_db),
):
    normalized = order_number.strip().upper()
    order = (
        db.query(Order)
        .options(
            joinedload(Order.customer),
            selectinload(Order.garments),
            selectinload(Order.payments),
        )
        .filter(Order.order_number == normalized, Order.is_archived == False)  # noqa: E712
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    digits = re.sub(r"\D", "", order.customer.phone)
    if not phoneLast4.strip() or not digits.endswith(phoneLast4.strip()):
        raise HTTPException(
            status_code=403,
            detail="Enter the last 4 digits of the registered mobile number to view order status",
        )

    ledger = compute_ledger_summary(order.total_amount, order.payments)
    return {
        "orderNumber": order.order_number,
        "customerName": order.customer.name,
        "status": order.status,
        "dueDate": order.due_date.isoformat(),
        "totalAmount": order.total_amount,
        "netPaid": ledger["netPaid"],
        "balanceDue": ledger["balanceDue"],
        "garments": [
            {
                "garmentCode": g.garment_code,
                "garmentType": g.garment_type,
                "title": g.title,
                "stage": g.stage,
                "stageLabel": STAGE_META.get(g.stage, {"en": g.stage, "hi": g.stage, "order": 1}),
                "dueDate": g.due_date.isoformat(),
                "hasIssue": g.has_issue,
            }
            for g in order.garments
            if not g.is_archived
        ],
    }
