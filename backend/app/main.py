from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.routers import (
    appointments,
    auth,
    catalogue,
    customers,
    dashboard,
    expenses,
    fabric,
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


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="StitchVilla API",
    description="Fashion Villa Tailoring Management System REST API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url, "http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.upload_dir), name="uploads")


@app.get("/api/health")
def health():
    return {"status": "ok", "product": "StitchVilla", "shop": "Fashion Villa"}


app.include_router(auth.router)
app.include_router(public.router)
app.include_router(catalogue.router)
app.include_router(dashboard.router)
app.include_router(customers.router)
app.include_router(measurements.router)
app.include_router(orders.router)
app.include_router(garments.router)
app.include_router(fabric.router)
app.include_router(payments.router)
app.include_router(staff.router)
app.include_router(appointments.router)
app.include_router(expenses.router)
app.include_router(reports.router)
app.include_router(settings_router.router)
