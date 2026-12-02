# StitchVilla — Fashion Villa Tailoring Management System

**StitchVilla** is the bespoke tailoring operations platform and public boutique website for **Fashion Villa** (`FV-YYYY-NNNN` orders). It replaces paper registers and slips with digital customer profiles, versioned measurements with frozen order snapshots, customer-supplied fabric custody tracking, a 10-stage production workflow, append-only Cash/UPI billing, PDF QR order slips, Excel/CSV exports, and bilingual English/Hindi staff support.

## Technology Stack

- **Frontend (`frontend/`)**: Next.js 15 (App Router, TypeScript), Tailwind CSS, shadcn/ui-pattern components, Lucide React, React Hook Form + Zod, TanStack Query, Progressive Web App (`manifest.webmanifest` + Service Worker).
- **Backend (`backend/`)**: Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy 2.0 ORM, Alembic migrations, PostgreSQL (`psycopg[binary]`, with zero-config SQLite local fallback), Argon2 password hashing + JWT access & refresh tokens with rotation, ReportLab PDF + QR code generation, `openpyxl` `.xlsx` & CSV exports, Cloudinary storage (with local fallback), and FastAPI `BackgroundTasks` notification worker (WhatsApp / SMS / Email).
- **CI & Tests**: `pytest` backend suite + GitHub Actions workflow in `.github/workflows/ci.yml`.

## Quick Start (Local Development)

### 1. Backend (FastAPI + Alembic + Seed)

```powershell
cd backend
.\.venv\Scripts\alembic upgrade head
.\.venv\Scripts\python -m app.seed
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

API docs (Swagger/OpenAPI): `http://localhost:8000/docs`

### 2. Frontend (Next.js PWA)

```powershell
cd frontend
npm run dev
```

Open `http://localhost:3000`:
- `/` — Public **Fashion Villa** website (Services, Gallery, Book Fitting Appointment, Enquiry Form, Live Order Tracker)
- `/login` — **StitchVilla** Staff Sign In
- `/app` — Role-based Staff Dashboard (Owner, Manager, Tailor)

## Demo Staff Accounts (Password: `stitch123`)

| Role | Phone | Email | Scope |
| --- | --- | --- | --- |
| **Owner** | `9876500001` | `owner@fashionvilla.in` | Full access, GST & limits settings, audit logs, staff creation |
| **Manager** | `9876500002` | `manager@fashionvilla.in` | Customers, measurements, orders, fabric, billing (within limits), appointments |
| **Tailor (Imran)** | `9876500003` | `imran@fashionvilla.in` | Own assigned garments, measurement snapshots, stage updates (EN / हिंदी) |

## Verification Commands

```powershell
# Backend tests
cd backend; .\.venv\Scripts\pytest -v

# Frontend production build
cd frontend; npm run build
```
