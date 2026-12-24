from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload

from app.core.cache import app_cache
from app.core.database import get_db
from app.core.security import require_roles
from app.models.models import AuditLog, NotificationLog, RefreshToken, ShopSettings, User
from app.services.audit import log_audit
from app.services.shop_settings import invalidate_shop_settings_cache, serialize_shop_settings

router = APIRouter(prefix="/api/settings", tags=["Settings"])


@router.get("")
def get_settings(
    _: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    s = db.query(ShopSettings).filter(ShopSettings.id == "default").first()
    return {"settings": serialize_shop_settings(s)}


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
        "appointmentsOpen": "appointments_open",
        "showCataloguePrices": "show_catalogue_prices",
        "announcementBanner": "announcement_banner",
        "managerCanViewReports": "manager_can_view_reports",
        "managerCanDeleteOrders": "manager_can_delete_orders",
        "tailorCanViewCustomerPhone": "tailor_can_view_customer_phone",
        "lockCompletedOrderEdits": "lock_completed_order_edits",
    }
    for key, attr in mapping.items():
        if key in body:
            val = body[key]
            if key == "announcementBanner" and isinstance(val, str):
                val = val.strip()[:280]
            setattr(s, attr, val)

    if "defaultCuttingMasterId" in body:
        cm_id = str(body["defaultCuttingMasterId"] or "").strip()
        if cm_id:
            cm_user = (
                db.query(User)
                .filter(
                    User.id == cm_id,
                    User.role == "CUTTING_MASTER",
                    User.is_active == True,  # noqa: E712
                    User.is_archived == False,  # noqa: E712
                )
                .first()
            )
            if not cm_user:
                raise HTTPException(
                    status_code=400,
                    detail="Selected Default Cutting Master is not an active Cutting Master",
                )
            s.default_cutting_master_id = cm_user.id
        else:
            s.default_cutting_master_id = None

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="UPDATE_SHOP_SETTINGS",
        entity_type="ShopSettings",
        entity_id="default",
        summary="Updated Fashion Villa shop, permissions & website settings",
    )
    db.commit()
    db.refresh(s)
    invalidate_shop_settings_cache()
    return {"settings": serialize_shop_settings(s)}


@router.get("/sessions")
def list_staff_sessions(
    _: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    users = (
        db.query(User)
        .filter(User.is_archived == False)  # noqa: E712
        .order_by(User.role.asc(), User.name.asc())
        .all()
    )
    active_tokens = (
        db.query(RefreshToken)
        .filter(RefreshToken.is_revoked == False)  # noqa: E712
        .all()
    )
    by_user: dict[str, list[RefreshToken]] = {}
    for tok in active_tokens:
        exp = tok.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp > now:
            by_user.setdefault(tok.user_id, []).append(tok)

    sessions = []
    for u in users:
        toks = by_user.get(u.id, [])
        latest = max((t.created_at for t in toks), default=None)
        sessions.append(
            {
                "userId": u.id,
                "name": u.name,
                "phone": u.phone,
                "role": u.role,
                "isActive": u.is_active,
                "activeDevices": len(toks),
                "lastLoginAt": latest.isoformat() if latest else None,
            }
        )
    return {"sessions": sessions}


@router.post("/sessions/{user_id}/revoke")
def revoke_user_sessions(
    user_id: str,
    current_user: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == user_id, User.is_archived == False).first()  # noqa: E712
    if not target:
        raise HTTPException(status_code=404, detail="Staff member not found")

    tokens = (
        db.query(RefreshToken)
        .filter(RefreshToken.user_id == user_id, RefreshToken.is_revoked == False)  # noqa: E712
        .all()
    )
    revoked_count = len(tokens)
    for tok in tokens:
        tok.is_revoked = True

    app_cache.set(
        f"revoked_before:{user_id}",
        datetime.now(timezone.utc).timestamp(),
        ttl_seconds=3700.0,
    )
    app_cache.delete(f"user:{user_id}")

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="REVOKE_STAFF_SESSIONS",
        entity_type="User",
        entity_id=target.id,
        summary=f"Forced sign-out on all devices for {target.name} ({revoked_count} session(s) revoked)",
    )
    db.commit()
    return {"message": f"Signed out {target.name} from all devices", "revokedCount": revoked_count}


@router.get("/audit-logs")
def get_audit_logs(
    entityType: str = Query(default=""),
    limit: int = Query(default=80, ge=1, le=200),
    _: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db),
):
    query = db.query(AuditLog).options(joinedload(AuditLog.actor))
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
