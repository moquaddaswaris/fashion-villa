from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import (
    DUMMY_PASSWORD_HASH,
    create_access_token,
    create_refresh_token,
    decode_refresh_token,
    get_current_user,
    verify_password,
)
from app.core.security_middleware import rate_limiter
from app.models.models import RefreshToken, User
from app.schemas.schemas import LanguageUpdate, LoginRequest, RefreshRequest
from app.services.audit import log_audit

router = APIRouter(prefix="/api/auth", tags=["Auth"])


def serialize_user(u: User) -> dict:
    return {
        "id": u.id,
        "name": u.name,
        "phone": u.phone,
        "email": u.email,
        "role": u.role,
        "specialty": u.specialty,
        "preferredLang": u.preferred_lang,
        "payModel": u.pay_model,
        "monthlySalary": u.monthly_salary,
        "defaultPieceRate": u.default_piece_rate,
    }


@router.post("/login")
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    ident = payload.identifier.strip()
    ident_norm = ident.lower()
    client_ip = request.client.host if request.client else "unknown"
    fail_key = f"fail:{client_ip}:{ident_norm}"

    if rate_limiter.is_locked(fail_key):
        raise HTTPException(
            status_code=429,
            detail="Too many failed attempts. Please wait 10 minutes before trying again.",
        )

    user = (
        db.query(User)
        .filter(
            User.is_archived == False,  # noqa: E712
            or_(User.phone == ident, User.email == ident_norm),
        )
        .first()
    )
    if not user:
        # Constant-time dummy verify prevents phone/email enumeration via timing
        verify_password(payload.password, DUMMY_PASSWORD_HASH)
        rate_limiter.record_failure(fail_key)
        raise HTTPException(status_code=401, detail="Invalid credentials")

    if not user.is_active or not verify_password(payload.password, user.password_hash):
        rate_limiter.record_failure(fail_key)
        raise HTTPException(status_code=401, detail="Invalid credentials")

    rate_limiter.clear_failures(fail_key)
    access_token = create_access_token(user)
    refresh_token = create_refresh_token(db, user, flush=False)
    db.commit()

    return {
        "accessToken": access_token,
        "refreshToken": refresh_token,
        "tokenType": "bearer",
        "user": serialize_user(user),
    }


@router.post("/refresh")
def refresh_tokens(payload: RefreshRequest, db: Session = Depends(get_db)):
    decoded = decode_refresh_token(payload.refresh_token)
    jti = decoded.get("jti")
    user_id = decoded.get("sub")

    stored = (
        db.query(RefreshToken)
        .filter(RefreshToken.token_jti == jti, RefreshToken.user_id == user_id)
        .first()
    )
    if not stored or stored.is_revoked:
        raise HTTPException(status_code=401, detail="Refresh token has been revoked")

    expires = stored.expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Refresh token expired")

    user = db.query(User).filter(User.id == user_id, User.is_active == True, User.is_archived == False).first()  # noqa: E712
    if not user:
        raise HTTPException(status_code=401, detail="User unavailable")

    # Rotate refresh token
    stored.is_revoked = True
    new_access = create_access_token(user)
    new_refresh = create_refresh_token(db, user)
    db.commit()

    return {
        "accessToken": new_access,
        "refreshToken": new_refresh,
        "user": serialize_user(user),
    }


@router.post("/logout")
def logout(payload: RefreshRequest, db: Session = Depends(get_db)):
    try:
        decoded = decode_refresh_token(payload.refresh_token)
        stored = db.query(RefreshToken).filter(RefreshToken.token_jti == decoded.get("jti")).first()
        if stored:
            stored.is_revoked = True
            db.commit()
    except HTTPException:
        pass
    return {"message": "Signed out"}


@router.get("/me")
def me(current_user: User = Depends(get_current_user)):
    return {"user": serialize_user(current_user)}


@router.patch("/language")
def update_language(
    payload: LanguageUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current_user.preferred_lang = payload.preferredLang
    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="UPDATE_LANGUAGE",
        entity_type="User",
        entity_id=current_user.id,
        summary=f"Switched staff UI language preference to {payload.preferredLang}",
    )
    db.commit()
    return {"id": current_user.id, "preferredLang": current_user.preferred_lang}
