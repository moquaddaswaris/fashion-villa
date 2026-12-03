from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_roles
from app.models.models import AuditLog, NotificationLog, ShopSettings, User
from app.services.audit import log_audit

router = APIRouter(prefix="/api/settings", tags=["Settings"])


def _serialize_settings(s: ShopSettings) -> dict:
    return {
        "id": s.id,
        "shopName": s.shop_name,
        "brandName": s.brand_name,
        "tagline": s.tagline,
        "phone": s.phone,
        "email": s.email,
        "address": s.address,
        "hoursJson": s.hours_json,
        "gstEnabled": s.gst_enabled,
        "gstin": s.gstin,
        "cgstRate": s.cgst_rate,
        "sgstRate": s.sgst_rate,
        "managerMaxDiscountPct": s.manager_max_discount_pct,
        "managerMaxRefundAmt": s.manager_max_refund_amt,
        "defaultPayModel": s.default_pay_model,
    }


@router.get("")
def get_settings(
    _: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    s = db.query(ShopSettings).filter(ShopSettings.id == "default").first()
    return {"settings": _serialize_settings(s) if s else None}


@router.patch("")
def update_settings(
    body: dict,
    current_user: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db),
):
    s = db.query(ShopSettings).filter(ShopSettings.id == "default").first()
    if not s:
        s = ShopSettings(id="default")
        db.add(s)

    mapping = {
        "shopName": "shop_name",
        "brandName": "brand_name",
        "tagline": "tagline",
        "phone": "phone",
        "email": "email",
        "address": "address",
        "hoursJson": "hours_json",
        "gstEnabled": "gst_enabled",
        "gstin": "gstin",
        "cgstRate": "cgst_rate",
        "sgstRate": "sgst_rate",
        "managerMaxDiscountPct": "manager_max_discount_pct",
        "managerMaxRefundAmt": "manager_max_refund_amt",
        "defaultPayModel": "default_pay_model",
    }
    for key, attr in mapping.items():
        if key in body:
            setattr(s, attr, body[key])

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="UPDATE_SHOP_SETTINGS",
        entity_type="ShopSettings",
        entity_id="default",
        summary="Updated Fashion Villa / StitchVilla shop settings",
    )
    db.commit()
    db.refresh(s)
    return {"settings": _serialize_settings(s)}


@router.get("/audit-logs")
def get_audit_logs(
    entityType: str = Query(default=""),
    limit: int = Query(default=80, ge=1, le=200),
    _: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db),
):
    query = db.query(AuditLog)
    if entityType.strip():
        query = query.filter(AuditLog.entity_type == entityType.strip())
    logs = query.order_by(AuditLog.created_at.desc()).limit(limit).all()
    return {
        "logs": [
            {
                "id": log.id,
                "actorName": log.actor.name,
                "actorRole": log.actor_role,
                "action": log.action,
                "entityType": log.entity_type,
                "entityId": log.entity_id,
                "summary": log.summary,
                "createdAt": log.created_at.isoformat(),
            }
            for log in logs
        ]
    }


@router.get("/notifications")
def get_notifications(
    _: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    logs = db.query(NotificationLog).order_by(NotificationLog.created_at.desc()).limit(50).all()
    return {
        "notifications": [
            {
                "id": n.id,
                "channel": n.channel,
                "recipient": n.recipient,
                "eventType": n.event_type,
                "message": n.message,
                "status": n.status,
                "createdAt": n.created_at.isoformat(),
            }
            for n in logs
        ]
    }
