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
from app.core.security_middleware import SecurityAndRateLimitMiddleware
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
    """Safely add newly introduced shop_settings columns on existing SQLite/Postgres DBs."""
    inspector = inspect(engine)
    if not inspector.has_table("shop_settings"):
        return
    existing = {col["name"] for col in inspector.get_columns("shop_settings")}
    is_sqlite = settings.database_url.startswith("sqlite")
    bool_true = "1" if is_sqlite else "TRUE"
    bool_false = "0" if is_sqlite else "FALSE"
    additions = [
        ("appointments_open", f"BOOLEAN NOT NULL DEFAULT {bool_true}"),
        ("show_catalogue_prices", f"BOOLEAN NOT NULL DEFAULT {bool_true}"),
        ("announcement_banner", "VARCHAR(280) NOT NULL DEFAULT ''"),
        ("manager_can_view_reports", f"BOOLEAN NOT NULL DEFAULT {bool_true}"),
        ("manager_can_delete_orders", f"BOOLEAN NOT NULL DEFAULT {bool_true}"),
        ("tailor_can_view_customer_phone", f"BOOLEAN NOT NULL DEFAULT {bool_true}"),
        ("lock_completed_order_edits", f"BOOLEAN NOT NULL DEFAULT {bool_false}"),
    ]
    missing = [(name, ddl) for name, ddl in additions if name not in existing]
    if not missing:
        return
    with engine.begin() as conn:
        for col_name, col_ddl in missing:
            conn.execute(text(f"ALTER TABLE shop_settings ADD COLUMN {col_name} {col_ddl}"))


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
