from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import inspect, text

from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.core.phone import normalize_indian_phone
from app.core.security_middleware import SecurityAndRateLimitMiddleware
from app.models.models import User
from app.routers import (
    appointments,
    auth,
    catalogue,
    customers,
    dashboard,
    expenses,
    garments,
    measurements,
    orders,
    payments,
    public,
    reports,
    settings as settings_router,
    staff,
)
from app.seed import seed_database


def _ensure_shop_settings_columns() -> None:
    """Safely add newly introduced columns on existing SQLite/Postgres DBs."""
    inspector = inspect(engine)
    is_sqlite = settings.database_url.startswith("sqlite")
    bool_true = "1" if is_sqlite else "TRUE"
    bool_false = "0" if is_sqlite else "FALSE"

    if inspector.has_table("shop_settings"):
        existing = {col["name"] for col in inspector.get_columns("shop_settings")}
        additions = [
            ("appointments_open", f"BOOLEAN NOT NULL DEFAULT {bool_true}"),
            ("show_catalogue_prices", f"BOOLEAN NOT NULL DEFAULT {bool_true}"),
            ("announcement_banner", "VARCHAR(280) NOT NULL DEFAULT ''"),
            ("manager_can_view_reports", f"BOOLEAN NOT NULL DEFAULT {bool_true}"),
            ("manager_can_delete_orders", f"BOOLEAN NOT NULL DEFAULT {bool_true}"),
            ("tailor_can_view_customer_phone", f"BOOLEAN NOT NULL DEFAULT {bool_true}"),
            ("lock_completed_order_edits", f"BOOLEAN NOT NULL DEFAULT {bool_false}"),
            ("default_cutting_master_id", "VARCHAR(32) NULL"),
        ]
        missing = [(name, ddl) for name, ddl in additions if name not in existing]
        if missing:
            with engine.begin() as conn:
                for col_name, col_ddl in missing:
                    conn.execute(text(f"ALTER TABLE shop_settings ADD COLUMN {col_name} {col_ddl}"))

    if inspector.has_table("order_garments"):
        garment_cols = {col["name"] for col in inspector.get_columns("order_garments")}
        if "assigned_cutting_master_id" not in garment_cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE order_garments ADD COLUMN assigned_cutting_master_id VARCHAR(32) NULL"))

    perf_indexes = [
        "CREATE INDEX IF NOT EXISTS ix_orders_active_status_created ON orders (is_archived, status, created_at)",
        "CREATE INDEX IF NOT EXISTS ix_garments_active_stage_due ON order_garments (is_archived, stage, due_date)",
        "CREATE INDEX IF NOT EXISTS ix_expenses_active_date ON expenses (is_archived, expense_date)",
        "CREATE INDEX IF NOT EXISTS ix_appointments_status_created ON appointments (status, created_at)",
        "CREATE INDEX IF NOT EXISTS ix_enquiries_status_created ON enquiries (status, created_at)",
    ]
    with engine.begin() as conn:
        for ddl in perf_indexes:
            try:
                conn.execute(text(ddl))
            except Exception:
                pass


def _normalize_existing_user_phones(db) -> None:
    """Clean up any staff phones stored with spaces/dashes so 10-digit login always works."""
    users = db.query(User).all()
    existing = {u.phone for u in users}
    changed = False
    for u in users:
        norm = normalize_indian_phone(u.phone)
        if norm and norm != u.phone and norm not in existing:
            existing.discard(u.phone)
            existing.add(norm)
            u.phone = norm
            changed = True
    if changed:
        db.commit()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    _ensure_shop_settings_columns()
    db = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
        db.execute(
            text(
                "UPDATE catalogue_items SET image_url = REPLACE(image_url, '.jpg', '.webp') "
                "WHERE image_url LIKE '/catalogue/%.jpg'"
            )
        )
        db.commit()
        _normalize_existing_user_phones(db)
        seed_database(db)
    finally:
        db.close()
    yield


is_prod = settings.environment == "production"

app = FastAPI(
    title="StitchVilla API",
    description="Fashion Villa Tailoring Management System REST API",
    version="1.1.0",
    docs_url=None if is_prod else "/docs",
    redoc_url=None if is_prod else "/redoc",
    lifespan=lifespan,
)

origins = [o.strip().rstrip("/") for o in settings.allowed_origins.split(",") if o.strip()]
if settings.frontend_url:
    clean_frontend = settings.frontend_url.strip().rstrip("/")
    if clean_frontend and clean_frontend not in origins:
        origins.append(clean_frontend)

app.add_middleware(GZipMiddleware, minimum_size=500)
app.add_middleware(SecurityAndRateLimitMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"^https://(fasion|fashion)-villa[a-zA-Z0-9-]*\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.upload_dir), name="uploads")


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, _exc: Exception):
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "product": "StitchVilla",
        "shop": "Fashion Villa",
        "environment": settings.environment,
    }


app.include_router(auth.router)
app.include_router(public.router)
app.include_router(catalogue.router)
app.include_router(dashboard.router)
app.include_router(customers.router)
app.include_router(measurements.router)
app.include_router(orders.router)
app.include_router(garments.router)
app.include_router(payments.router)
app.include_router(staff.router)
app.include_router(appointments.router)
app.include_router(expenses.router)
app.include_router(reports.router)
app.include_router(settings_router.router)
