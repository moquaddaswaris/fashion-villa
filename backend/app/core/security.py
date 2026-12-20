import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Callable, Iterable
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from app.core.cache import app_cache
from app.core.config import settings
from app.core.database import get_db
from app.models.models import RefreshToken, User

pwd_context = CryptContext(
    schemes=["argon2"],
    deprecated="auto",
    argon2__time_cost=2,
    argon2__memory_cost=19456,
    argon2__parallelism=1,
)
DUMMY_PASSWORD_HASH = pwd_context.hash("stitchvilla-timing-guard-2026")
bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    return pwd_context.verify(plain_password, password_hash)


def create_access_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=settings.access_token_expire_minutes)
    payload = {
        "sub": user.id,
        "role": user.role,
        "jti": uuid.uuid4().hex,
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": expire,
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")


def create_refresh_token(db: Session, user: User, flush: bool = True) -> str:
    expire = datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_expire_days)
    jti = uuid.uuid4().hex
    db.add(RefreshToken(user_id=user.id, token_jti=jti, expires_at=expire))
    if flush:
        db.flush()
    payload = {
        "sub": user.id,
        "jti": jti,
        "type": "refresh",
        "exp": expire,
    }
    return jwt.encode(payload, settings.jwt_refresh_secret, algorithm="HS256")


def decode_refresh_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, settings.jwt_refresh_secret, algorithms=["HS256"])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid refresh token type")
        return payload
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token")


@dataclass(frozen=True)
class CachedUser:
    id: str
    name: str
    phone: str
    email: str | None
    role: str
    specialty: str | None
    preferred_lang: str
    pay_model: str | None
    monthly_salary: float | None
    default_piece_rate: float | None
    is_active: bool
    is_archived: bool


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User | CachedUser:
    if not credentials or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    try:
        payload = jwt.decode(credentials.credentials, settings.jwt_secret, algorithms=["HS256"])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user_id = payload.get("sub")
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired access token")

    revoked_before = app_cache.get(f"revoked_before:{user_id}")
    if revoked_before is not None and float(payload.get("iat") or 0) <= float(revoked_before):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session signed out by owner")

    cache_key = f"user:{user_id}"
    cached = app_cache.get(cache_key)
    if cached is not None:
        if not cached.is_active or cached.is_archived:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account inactive or unavailable")
        return cached

    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.is_active or user.is_archived:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account inactive or unavailable")

    snapshot = CachedUser(
        id=user.id,
        name=user.name,
        phone=user.phone,
        email=user.email,
        role=user.role,
        specialty=user.specialty,
        preferred_lang=user.preferred_lang,
        pay_model=user.pay_model,
        monthly_salary=user.monthly_salary,
        default_piece_rate=user.default_piece_rate,
        is_active=user.is_active,
        is_archived=user.is_archived,
    )
    app_cache.set(cache_key, snapshot, ttl_seconds=20.0)
    return snapshot


def require_roles(*allowed_roles: str) -> Callable:
    allowed: Iterable[str] = set(allowed_roles)

    def _checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission for this action",
            )
        return current_user

    return _checker
