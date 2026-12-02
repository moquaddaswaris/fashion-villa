from datetime import datetime, timezone
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_roles
from app.models.models import FabricRecord, Order, User
from app.schemas.schemas import FabricUsageUpdate
from app.services.audit import log_audit
from app.services.storage import save_upload_file

router = APIRouter(prefix="/api/fabric", tags=["Fabric"])


@router.get("")
def list_fabric_records(
    _: User = Depends(require_roles("OWNER", "MANAGER", "TAILOR")),
    db: Session = Depends(get_db),
):
    records = (
        db.query(FabricRecord)
        .join(Order)
        .filter(FabricRecord.is_archived == False, Order.is_archived == False)  # noqa: E712
        .order_by(FabricRecord.created_at.desc())
        .all()
    )
    return {
        "fabrics": [
            {
                "id": f.id,
                "orderId": f.order_id,
                "orderNumber": f.order.order_number,
                "customerName": f.order.customer.name,
                "customerPhone": f.order.customer.phone,
                "fabricType": f.fabric_type,
                "color": f.color,
                "metersReceived": f.meters_received,
                "metersUsed": f.meters_used,
                "metersReturned": f.meters_returned,
                "metersWasted": f.meters_wasted,
                "conditionNotes": f.condition_notes,
                "photoUrl": f.photo_url,
                "customerAcknowledged": f.customer_acknowledged,
                "acknowledgedByName": f.acknowledged_by_name,
                "createdAt": f.created_at.isoformat(),
            }
            for f in records
        ]
    }


@router.post("", status_code=201)
def create_fabric_record(
    orderId: str = Form(...),
    fabricType: str = Form(...),
    color: str = Form(...),
    metersReceived: float = Form(...),
    conditionNotes: str = Form(default=""),
    customerAcknowledged: bool = Form(default=False),
    acknowledgedByName: str = Form(default=""),
    photo: UploadFile | None = File(default=None),
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == orderId, Order.is_archived == False).first()  # noqa: E712
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if metersReceived <= 0:
        raise HTTPException(status_code=400, detail="Meters received must be greater than zero")

    photo_url = save_upload_file(photo, folder="fabric") if photo and photo.filename else None

    fabric = FabricRecord(
        order_id=order.id,
        fabric_type=fabricType.strip(),
        color=color.strip(),
        meters_received=metersReceived,
        condition_notes=conditionNotes.strip() or None,
        photo_url=photo_url,
        customer_acknowledged=customerAcknowledged,
        acknowledged_at=datetime.now(timezone.utc) if customerAcknowledged else None,
        acknowledged_by_name=(acknowledgedByName.strip() or order.customer.name) if customerAcknowledged else None,
        recorded_by_id=current_user.id,
    )
    db.add(fabric)
    db.flush()

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="CREATE_FABRIC_RECORD",
        entity_type="FabricRecord",
        entity_id=fabric.id,
        summary=f"Recorded {metersReceived}m {color} {fabricType} for {order.order_number}",
    )
    db.commit()
    return {"id": fabric.id, "photoUrl": fabric.photo_url}


@router.patch("/{fabric_id}")
def update_fabric_usage(
    fabric_id: str,
    payload: FabricUsageUpdate,
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    fabric = db.query(FabricRecord).filter(FabricRecord.id == fabric_id).first()
    if not fabric:
        raise HTTPException(status_code=404, detail="Fabric record not found")

    total_accounted = payload.metersUsed + payload.metersReturned + payload.metersWasted
    if total_accounted > fabric.meters_received + 0.01:
        raise HTTPException(
            status_code=400,
            detail=f"Used + Returned + Wasted ({total_accounted:.2f}m) cannot exceed received ({fabric.meters_received}m)",
        )

    fabric.meters_used = payload.metersUsed
    fabric.meters_returned = payload.metersReturned
    fabric.meters_wasted = payload.metersWasted
    if payload.conditionNotes is not None:
        fabric.condition_notes = payload.conditionNotes
    if payload.customerAcknowledged is not None:
        fabric.customer_acknowledged = payload.customerAcknowledged
        if payload.customerAcknowledged:
            fabric.acknowledged_at = fabric.acknowledged_at or datetime.now(timezone.utc)
            fabric.acknowledged_by_name = payload.acknowledgedByName or fabric.order.customer.name

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="UPDATE_FABRIC_USAGE",
        entity_type="FabricRecord",
        entity_id=fabric.id,
        summary=f"Updated fabric ({fabric.fabric_type}): used {payload.metersUsed}m, returned {payload.metersReturned}m, wasted {payload.metersWasted}m",
    )
    db.commit()
    return {"id": fabric.id, "metersUsed": fabric.meters_used, "metersReturned": fabric.meters_returned}
