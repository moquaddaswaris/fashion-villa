import time
import uuid
from collections import defaultdict, deque
from threading import Lock
from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from app.core.config import settings


class SlidingWindowRateLimiter:
    """Thread-safe in-memory rate limiter for auth and public submission endpoints."""

    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._failures: dict[str, deque[float]] = defaultdict(deque)
        self._locked_until: dict[str, float] = {}
        self._lock = Lock()

    def allow(self, key: str, limit: int, window_seconds: int = 60) -> bool:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            q = self._hits[key]
            while q and q[0] < cutoff:
                q.popleft()
            if len(q) >= limit:
                return False
            q.append(now)
            return True

    def is_locked(self, key: str) -> bool:
        now = time.monotonic()
        with self._lock:
            until = self._locked_until.get(key)
            if until and until > now:
                return True
            if until:
                self._locked_until.pop(key, None)
            return False

    def record_failure(self, key: str, max_attempts: int = 5, window_seconds: int = 300, lock_seconds: int = 600) -> None:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            q = self._failures[key]
            while q and q[0] < cutoff:
                q.popleft()
            q.append(now)
            if len(q) >= max_attempts:
                self._locked_until[key] = now + lock_seconds
                q.clear()

    def clear_failures(self, key: str) -> None:
        with self._lock:
            self._failures.pop(key, None)
            self._locked_until.pop(key, None)


rate_limiter = SlidingWindowRateLimiter()


class SecurityAndRateLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        req_id = uuid.uuid4().hex[:12]
        start = time.perf_counter()
        client_ip = request.client.host if request.client else "unknown"
        path = request.url.path

        if request.method == "POST":
            if path.startswith("/api/auth/login"):
                if not rate_limiter.allow(f"login:{client_ip}", limit=15, window_seconds=60):
                    return JSONResponse(
                        status_code=429,
                        content={"detail": "Too many login attempts. Please wait a minute."},
                    )
            elif path.startswith("/api/public/"):
                if not rate_limiter.allow(f"public:{client_ip}", limit=20, window_seconds=60):
                    return JSONResponse(
                        status_code=429,
                        content={"detail": "Too many requests. Please try again shortly."},
                    )

        response = await call_next(request)
        elapsed_ms = round((time.perf_counter() - start) * 1000, 2)

        response.headers["X-Request-ID"] = req_id
        response.headers["X-Process-Time"] = f"{elapsed_ms}ms"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"

        if path.startswith("/api/auth/"):
            response.headers["Cache-Control"] = "no-store"
            response.headers["Pragma"] = "no-cache"

        if settings.environment == "production":
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

        return response
