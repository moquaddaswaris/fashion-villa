import time
import uuid
from pathlib import Path
from fastapi import HTTPException, UploadFile
from app.core.config import settings

ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB


def save_upload_file(file: UploadFile, folder: str = "fabric") -> str:
    """Validates image type/size and uploads to Cloudinary or local uploads/."""
    ext = Path(file.filename or "photo.jpg").suffix.lower() or ".jpg"
    if ext not in ALLOWED_IMAGE_EXTS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file format. Upload JPG, PNG, or WEBP images only.",
        )

    raw = file.file.read(MAX_UPLOAD_BYTES + 1)
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=400, detail="File size exceeds 5 MB limit.")

    if settings.cloudinary_url:
        try:
            import io
            import cloudinary
            import cloudinary.uploader

            cloudinary.config(cloudinary_url=settings.cloudinary_url)
            res = cloudinary.uploader.upload(io.BytesIO(raw), folder=f"stitchvilla/{folder}")
            return str(res.get("secure_url") or res.get("url"))
        except Exception:
            pass

    upload_root = Path(settings.upload_dir)
    upload_root.mkdir(parents=True, exist_ok=True)
    filename = f"{folder}-{int(time.time())}-{uuid.uuid4().hex[:8]}{ext}"
    target = upload_root / filename
    with open(target, "wb") as out:
        out.write(raw)
    return f"/uploads/{filename}"
