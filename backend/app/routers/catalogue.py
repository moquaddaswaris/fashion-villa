from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile
from sqlalchemy.orm import Session

from app.core.cache import app_cache
from app.core.database import get_db
from app.core.security import require_roles
from app.models.models import CatalogueItem, User
from app.services.audit import log_audit
from app.services.storage import save_upload_file

router = APIRouter(tags=["Catalogue"])


def _serialize_item(item: CatalogueItem) -> dict:
    return {
        "id": item.id,
        "title": item.title,
        "category": item.category,
        "description": item.description,
        "fabricSuggestion": item.fabric_suggestion,
        "startingPrice": item.starting_price,
        "turnaroundDays": item.turnaround_days,
        "imageUrl": item.image_url,
        "isFeatured": item.is_featured,
        "createdAt": item.created_at.isoformat() if item.created_at else None,
    }


@router.get("/api/public/catalogue")
def list_public_catalogue(
    response: Response,
    category: str = Query(default=""),
    db: Session = Depends(get_db),
):
    response.headers["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
    cat = category.strip().upper()
    cache_key = f"public:catalogue:{cat}"
    cached = app_cache.get(cache_key)
    if cached is not None:
        return cached

    query = db.query(CatalogueItem).filter(CatalogueItem.is_archived == False)  # noqa: E712
    if cat:
        query = query.filter(CatalogueItem.category == cat)
    items = query.order_by(CatalogueItem.is_featured.desc(), CatalogueItem.created_at.desc()).all()
    payload = {"items": [_serialize_item(i) for i in items]}
    return app_cache.set(cache_key, payload, ttl_seconds=300.0)


@router.get("/api/catalogue")
def list_staff_catalogue(
    _: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    items = (
        db.query(CatalogueItem)
        .filter(CatalogueItem.is_archived == False)  # noqa: E712
        .order_by(CatalogueItem.created_at.desc())
        .all()
    )
    return {"items": [_serialize_item(i) for i in items]}


@router.post("/api/catalogue", status_code=201)
def create_catalogue_item(
    title: str = Form(...),
    category: str = Form(...),
    description: str = Form(...),
    fabricSuggestion: str = Form(default=""),
    startingPrice: float = Form(default=1200.0),
    turnaroundDays: int = Form(default=6),
    isFeatured: bool = Form(default=True),
    image: UploadFile | None = File(default=None),
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    image_url = save_upload_file(image, folder="catalogue") if image and image.filename else None
    item = CatalogueItem(
        title=title.strip(),
        category=category.strip().upper(),
        description=description.strip(),
        fabric_suggestion=fabricSuggestion.strip() or None,
        starting_price=startingPrice,
        turnaround_days=turnaroundDays,
        image_url=image_url,
        is_featured=isFeatured,
        created_by_id=current_user.id,
    )
    db.add(item)
    db.flush()

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="CREATE_CATALOGUE_ITEM",
        entity_type="CatalogueItem",
        entity_id=item.id,
        summary=f"Added catalogue style '{item.title}' ({item.category})",
    )
    db.commit()
    db.refresh(item)
    app_cache.invalidate_prefix("public:catalogue:")
    return {"item": _serialize_item(item)}


@router.patch("/api/catalogue/{item_id}")
def update_catalogue_item_json(
    item_id: str,
    body: dict,
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    item = db.query(CatalogueItem).filter(CatalogueItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Catalogue item not found")
    if "title" in body and str(body["title"]).strip():
        item.title = str(body["title"]).strip()
    if "category" in body and str(body["category"]).strip():
        item.category = str(body["category"]).strip().upper()
    if "description" in body:
        item.description = str(body["description"]).strip()
    if "fabricSuggestion" in body:
        item.fabric_suggestion = str(body["fabricSuggestion"]).strip() or None
    if "isFeatured" in body:
        item.is_featured = bool(body["isFeatured"])
    if "startingPrice" in body:
        item.starting_price = float(body["startingPrice"])
    if "turnaroundDays" in body:
        item.turnaround_days = int(body["turnaroundDays"])
    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="UPDATE_CATALOGUE_ITEM",
        entity_type="CatalogueItem",
        entity_id=item.id,
        summary=f"Updated catalogue item '{item.title}'",
    )
    db.commit()
    app_cache.invalidate_prefix("public:catalogue:")
    return {"item": _serialize_item(item)}


@router.put("/api/catalogue/{item_id}")
def update_catalogue_item_form(
    item_id: str,
    title: str = Form(...),
    category: str = Form(...),
    description: str = Form(...),
    fabricSuggestion: str = Form(default=""),
    startingPrice: float = Form(default=1200.0),
    turnaroundDays: int = Form(default=6),
    isFeatured: bool = Form(default=True),
    image: UploadFile | None = File(default=None),
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    item = db.query(CatalogueItem).filter(CatalogueItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Catalogue item not found")

    item.title = title.strip()
    item.category = category.strip().upper()
    item.description = description.strip()
    item.fabric_suggestion = fabricSuggestion.strip() or None
    item.starting_price = startingPrice
    item.turnaround_days = turnaroundDays
    item.is_featured = isFeatured
    if image and image.filename:
        item.image_url = save_upload_file(image, folder="catalogue")

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="UPDATE_CATALOGUE_ITEM",
        entity_type="CatalogueItem",
        entity_id=item.id,
        summary=f"Edited catalogue style '{item.title}' ({item.category})",
    )
    db.commit()
    db.refresh(item)
    app_cache.invalidate_prefix("public:catalogue:")
    return {"item": _serialize_item(item)}


@router.post("/api/catalogue/{item_id}/archive")
def archive_catalogue_item(
    item_id: str,
    current_user: User = Depends(require_roles("OWNER", "MANAGER")),
    db: Session = Depends(get_db),
):
    item = db.query(CatalogueItem).filter(CatalogueItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Catalogue item not found")
    item.is_archived = True
    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="ARCHIVE_CATALOGUE_ITEM",
        entity_type="CatalogueItem",
        entity_id=item.id,
        summary=f"Archived catalogue item '{item.title}'",
    )
    db.commit()
    app_cache.invalidate_prefix("public:catalogue:")
    return {"id": item.id, "isArchived": True}
