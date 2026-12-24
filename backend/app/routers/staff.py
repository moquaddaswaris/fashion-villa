from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, selectinload

from app.core.cache import app_cache
from app.core.database import get_db
from app.core.phone import phone_lookup_variants, validate_indian_phone
from app.core.security import hash_password, require_roles
from app.models.models import Attendance, ShopSettings, User
from app.schemas.schemas import StaffCreate
from app.services.audit import log_audit
from app.services.shop_settings import invalidate_shop_settings_cache

router = APIRouter(prefix="/api/staff", tags=["Staff"])


@router.get("/tailors")
def list_tailors(
    _: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    cached = app_cache.get("staff:tailors")
    if cached is not None:
        return cached

    tailors = (
        db.query(User)
        .filter(User.role == "TAILOR", User.is_active == True, User.is_archived == False)  # noqa: E712
        .order_by(User.name.asc())
        .all()
    )
    payload = {
        "tailors": [
            {
                "id": t.id,
                "name": t.name,
                "phone": t.phone,
                "specialty": t.specialty,
                "defaultPieceRate": t.default_piece_rate,
                "payModel": t.pay_model,
            }
            for t in tailors
        ]
    }
    return app_cache.set("staff:tailors", payload, ttl_seconds=120.0)


@router.get("/cutting-masters")
def list_cutting_masters(
    _: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    cached = app_cache.get("staff:cutting-masters")
    if cached is not None:
        return cached

    masters = (
        db.query(User)
        .filter(User.role == "CUTTING_MASTER", User.is_active == True, User.is_archived == False)  # noqa: E712
        .order_by(User.name.asc())
        .all()
    )
    payload = {
        "cuttingMasters": [
            {
                "id": cm.id,
                "name": cm.name,
                "phone": cm.phone,
                "specialty": cm.specialty,
            }
            for cm in masters
        ]
    }
    return app_cache.set("staff:cutting-masters", payload, ttl_seconds=120.0)


@router.get("")
def list_staff(
    _: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    staff = (
        db.query(User)
        .options(selectinload(User.assigned_garments), selectinload(User.attendances))
        .filter(User.is_archived == False, User.role.in_(["OWNER", "MANAGER", "CUTTING_MASTER", "TAILOR"]))  # noqa: E712
        .order_by(User.role.asc(), User.name.asc())
        .all()
    )
    result = []
    for s in staff:
        garments = [g for g in s.assigned_garments if not g.is_archived]
        completed = [g for g in garments if g.stage in ("READY", "DELIVERED")]
        today_att = next((a for a in s.attendances if a.date == today), None)
        result.append(
            {
                "id": s.id,
                "name": s.name,
                "phone": s.phone,
                "email": s.email,
                "role": s.role,
                "specialty": s.specialty,
                "preferredLang": s.preferred_lang,
                "payModel": s.pay_model,
                "monthlySalary": s.monthly_salary,
                "defaultPieceRate": s.default_piece_rate,
                "isActive": s.is_active,
                "todayAttendance": {"status": today_att.status, "checkIn": today_att.check_in}
                if today_att
                else None,
                "stats": {
                    "activeTasks": len([g for g in garments if g.stage != "DELIVERED"]),
                    "completedTasks": len(completed),
                    "pieceEarnings": round(sum(g.piece_rate_amount for g in completed), 2),
                    "totalReworks": sum(g.rework_count for g in garments),
                },
            }
        )
    return {"staff": result}


@router.post("", status_code=201)
def create_staff(
    payload: StaffCreate,
    current_user: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db),
):
    phone = validate_indian_phone(payload.phone)
    if db.query(User).filter(User.phone.in_(phone_lookup_variants(phone))).first():
        raise HTTPException(status_code=409, detail="A user with this mobile number already exists")

    user = User(
        name=payload.name.strip(),
        phone=phone,
        email=payload.email.strip().lower() if payload.email else None,
        password_hash=hash_password(payload.password),
        role=payload.role,
        specialty=payload.specialty,
        preferred_lang=payload.preferredLang,
        pay_model=payload.payModel,
        monthly_salary=payload.monthlySalary,
        default_piece_rate=payload.defaultPieceRate,
    )
    db.add(user)
    db.flush()

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="CREATE_STAFF",
        entity_type="User",
        entity_id=user.id,
        summary=f"Created staff account for {user.name} ({user.role})",
    )
    if user.role != "CUTTING_MASTER" or not user.is_active:
        shop_cfg = db.query(ShopSettings).filter(ShopSettings.id == "default").first()
        if shop_cfg and shop_cfg.default_cutting_master_id == user.id:
            shop_cfg.default_cutting_master_id = None
            invalidate_shop_settings_cache()

    db.commit()
    app_cache.invalidate_prefix("staff:")
    app_cache.invalidate_prefix("dashboard:")
    app_cache.invalidate_prefix("reports:")
    return {"id": user.id, "name": user.name, "role": user.role}


@router.patch("/{staff_id}")
def update_staff(
    staff_id: str,
    body: dict,
    current_user: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == staff_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Staff member not found")

    if "name" in body and str(body["name"]).strip():
        user.name = str(body["name"]).strip()
    if "phone" in body and str(body["phone"]).strip():
        new_phone = validate_indian_phone(str(body["phone"]))
        conflict = (
            db.query(User)
            .filter(User.phone.in_(phone_lookup_variants(new_phone)), User.id != user.id)
            .first()
        )
        if conflict:
            raise HTTPException(status_code=409, detail="Another staff account already uses this mobile number")
        user.phone = new_phone
    if "email" in body:
        user.email = str(body["email"]).strip().lower() or None
    if "password" in body and len(str(body["password"])) >= 6:
        user.password_hash = hash_password(str(body["password"]))
    if user.role != "OWNER":
        if body.get("role") in ("MANAGER", "CUTTING_MASTER", "TAILOR"):
            user.role = body["role"]
        if "isActive" in body:
            user.is_active = bool(body["isActive"])
    if "payModel" in body:
        user.pay_model = body["payModel"]
    if "monthlySalary" in body:
        user.monthly_salary = float(body["monthlySalary"])
    if "defaultPieceRate" in body:
        user.default_piece_rate = float(body["defaultPieceRate"])
    if "specialty" in body:
        user.specialty = body["specialty"]

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="UPDATE_STAFF_PERMISSIONS",
        entity_type="User",
        entity_id=user.id,
        summary=f"Updated staff settings for {user.name}",
    )
    if user.role != "CUTTING_MASTER" or not user.is_active:
        shop_cfg = db.query(ShopSettings).filter(ShopSettings.id == "default").first()
        if shop_cfg and shop_cfg.default_cutting_master_id == user.id:
            shop_cfg.default_cutting_master_id = None
            invalidate_shop_settings_cache()

    db.commit()
    app_cache.invalidate_prefix(f"user:{staff_id}")
    app_cache.invalidate_prefix("staff:")
    app_cache.invalidate_prefix("dashboard:")
    app_cache.invalidate_prefix("reports:")
    return {"id": user.id, "role": user.role, "isActive": user.is_active}


@router.post("/{staff_id}/attendance")
def mark_attendance(
    staff_id: str,
    body: dict,
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    date_str = str(body.get("date") or datetime.now(timezone.utc).strftime("%Y-%m-%d"))
    status_val = str(body.get("status") or "PRESENT")
    check_in = str(body.get("checkIn") or "10:00")

    existing = (
        db.query(Attendance)
        .filter(Attendance.user_id == staff_id, Attendance.date == date_str)
        .first()
    )
    if existing:
        existing.status = status_val
        existing.check_in = check_in
        existing.recorded_by_id = current_user.id
    else:
        db.add(
            Attendance(
                user_id=staff_id,
                date=date_str,
                status=status_val,
                check_in=check_in,
                recorded_by_id=current_user.id,
            )
        )
    if user.role != "CUTTING_MASTER" or not user.is_active:
        shop_cfg = db.query(ShopSettings).filter(ShopSettings.id == "default").first()
        if shop_cfg and shop_cfg.default_cutting_master_id == user.id:
            shop_cfg.default_cutting_master_id = None
            invalidate_shop_settings_cache()

    db.commit()
    return {"userId": staff_id, "date": date_str, "status": status_val}
