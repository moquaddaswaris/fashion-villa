from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.cache import app_cache
from app.core.database import get_db
from app.core.security import require_roles
from app.models.models import Appointment, Customer, Enquiry, User
from app.services.audit import log_audit
from app.services.notifications import dispatch_email_task
from app.services.numbering import generate_next_customer_code

router = APIRouter(prefix="/api/appointments", tags=["Appointments"])


@router.get("")
def list_appointments_and_enquiries(
    _: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    appts = db.query(Appointment).order_by(Appointment.created_at.desc()).all()
    enqs = db.query(Enquiry).order_by(Enquiry.created_at.desc()).all()
    return {
        "appointments": [
            {
                "id": a.id,
                "customerName": a.customer_name,
                "phone": a.phone,
                "email": a.email,
                "preferredDate": a.preferred_date,
                "preferredSlot": a.preferred_slot,
                "serviceType": a.service_type,
                "notes": a.notes,
                "status": a.status,
                "linkedCustomerId": a.linked_customer_id,
                "createdAt": a.created_at.isoformat(),
            }
            for a in appts
        ],
        "enquiries": [
            {
                "id": e.id,
                "name": e.name,
                "phone": e.phone,
                "email": e.email,
                "subject": e.subject,
                "message": e.message,
                "status": e.status,
                "linkedCustomerId": e.linked_customer_id,
                "createdAt": e.created_at.isoformat(),
            }
            for e in enqs
        ],
    }


@router.patch("/appointments/{appt_id}")
def update_appointment_status(
    appt_id: str,
    body: dict,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    appt = db.query(Appointment).filter(Appointment.id == appt_id).first()
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found")
    status_val = str(body.get("status") or "CONFIRMED")
    appt.status = status_val
    appt.handled_by_id = current_user.id
    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="UPDATE_APPOINTMENT",
        entity_type="Appointment",
        entity_id=appt.id,
        summary=f"Appointment for {appt.customer_name} marked {status_val}",
    )
    db.commit()
    app_cache.invalidate_prefix("dashboard:")

    if status_val == "CONFIRMED" and appt.email:
        background_tasks.add_task(
            dispatch_email_task,
            appt.email,
            "APPOINTMENT_CONFIRMED",
            "Fashion Villa — Fitting Appointment Confirmed",
            f"Namaste {appt.customer_name},\n\nYour Fashion Villa fitting appointment on {appt.preferred_date} ({appt.preferred_slot}) is CONFIRMED.\n\nWarm regards,\nFashion Villa Atelier",
        )

    return {"id": appt.id, "status": appt.status}


@router.patch("/enquiries/{enq_id}")
def update_enquiry_status(
    enq_id: str,
    body: dict,
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    enq = db.query(Enquiry).filter(Enquiry.id == enq_id).first()
    if not enq:
        raise HTTPException(status_code=404, detail="Enquiry not found")
    enq.status = str(body.get("status") or "IN_PROGRESS")
    enq.handled_by_id = current_user.id
    db.commit()
    app_cache.invalidate_prefix("dashboard:")
    return {"id": enq.id, "status": enq.status}


@router.post("/convert-customer")
def convert_to_customer(
    body: dict,
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    name = str(body.get("name") or "").strip()
    phone = str(body.get("phone") or "").strip()
    if not name or not phone:
        raise HTTPException(status_code=400, detail="Name and phone are required")

    customer = db.query(Customer).filter(Customer.phone == phone).first()
    if not customer:
        customer = Customer(
            customer_code=generate_next_customer_code(db),
            name=name,
            phone=phone,
        )
        db.add(customer)
        db.flush()

    source_type = body.get("sourceType")
    source_id = body.get("sourceId")
    if source_type == "APPOINTMENT" and source_id:
        appt = db.query(Appointment).filter(Appointment.id == source_id).first()
        if appt:
            appt.linked_customer_id = customer.id
            appt.status = "CONFIRMED"
            appt.handled_by_id = current_user.id
    elif source_type == "ENQUIRY" and source_id:
        enq = db.query(Enquiry).filter(Enquiry.id == source_id).first()
        if enq:
            enq.linked_customer_id = customer.id
            enq.status = "CONVERTED"
            enq.handled_by_id = current_user.id

    db.commit()
    app_cache.invalidate_prefix("dashboard:")
    return {"customer": {"id": customer.id, "name": customer.name, "customerCode": customer.customer_code}}
