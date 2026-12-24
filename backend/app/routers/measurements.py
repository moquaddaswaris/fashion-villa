import json
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.core.constants import MEASUREMENT_TEMPLATES
from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.models import Customer, MeasurementProfile, User
from app.schemas.schemas import MeasurementCreate
from app.services.audit import log_audit

router = APIRouter(prefix="/api/measurements", tags=["Measurements"])


@router.get("/templates")
def get_templates(_: User = Depends(get_current_user)):
    return {"templates": MEASUREMENT_TEMPLATES}


@router.get("/customer/{customer_id}")
def list_customer_measurements(
    customer_id: str,
    _: User = Depends(require_roles("OWNER", "MANAGER", "CUTTING_MASTER", "TAILOR")),
    db: Session = Depends(get_db),
):
    profiles = (
        db.query(MeasurementProfile)
        .options(joinedload(MeasurementProfile.recorded_by))
        .filter(MeasurementProfile.customer_id == customer_id)
        .order_by(MeasurementProfile.garment_type.asc(), MeasurementProfile.version.desc())
        .all()
    )
    return {
        "profiles": [
            {
                "id": p.id,
                "customerId": p.customer_id,
                "garmentType": p.garment_type,
                "label": p.label,
                "version": p.version,
                "unit": p.unit,
                "measurementsJson": p.measurements_json,
                "notes": p.notes,
                "isLatest": p.is_latest,
                "recordedByName": p.recorded_by.name if p.recorded_by else None,
                "createdAt": p.created_at.isoformat(),
            }
            for p in profiles
        ]
    }


@router.post("", status_code=201)
def create_measurement_version(
    payload: MeasurementCreate,
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    customer = (
        db.query(Customer)
        .filter(Customer.id == payload.customerId, Customer.is_archived == False)  # noqa: E712
        .first()
    )
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    latest = (
        db.query(MeasurementProfile)
        .filter(
            MeasurementProfile.customer_id == payload.customerId,
            MeasurementProfile.garment_type == payload.garmentType,
        )
        .order_by(MeasurementProfile.version.desc())
        .first()
    )
    next_version = (latest.version if latest else 0) + 1

    if latest:
        db.query(MeasurementProfile).filter(
            MeasurementProfile.customer_id == payload.customerId,
            MeasurementProfile.garment_type == payload.garmentType,
            MeasurementProfile.is_latest == True,  # noqa: E712
        ).update({"is_latest": False})

    profile = MeasurementProfile(
        customer_id=customer.id,
        garment_type=payload.garmentType,
        label=payload.label.strip(),
        version=next_version,
        unit=payload.unit,
        measurements_json=json.dumps(payload.measurements),
        notes=payload.notes,
        recorded_by_id=current_user.id,
        is_latest=True,
    )
    db.add(profile)
    db.flush()

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="CREATE_MEASUREMENT_VERSION",
        entity_type="MeasurementProfile",
        entity_id=profile.id,
        summary=f"Recorded {payload.garmentType} measurements v{next_version} for {customer.name}",
        before={"version": latest.version, "measurements": latest.measurements_json} if latest else None,
        after={"version": next_version, "measurements": profile.measurements_json},
    )
    db.commit()
    db.refresh(profile)

    return {
        "profile": {
            "id": profile.id,
            "customerId": profile.customer_id,
            "garmentType": profile.garment_type,
            "label": profile.label,
            "version": profile.version,
            "unit": profile.unit,
            "measurementsJson": profile.measurements_json,
            "isLatest": profile.is_latest,
            "createdAt": profile.created_at.isoformat(),
        }
    }
