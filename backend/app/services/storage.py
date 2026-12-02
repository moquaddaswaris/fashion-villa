import os
import time
import uuid
from pathlib import Path
from fastapi import UploadFile
from app.core.config import settings


def save_upload_file(file: UploadFile, folder: str = "fabric") -> str:
    """Uploads to Cloudinary when CLOUDINARY_URL is configured; otherwise stores in local uploads/."""
    if settings.cloudinary_url:
        try:
            import cloudinary
            import cloudinary.uploader

            cloudinary.config(cloudinary_url=settings.cloudinary_url)
            res = cloudinary.uploader.upload(file.file, folder=f"stitchvilla/{folder}")
            return str(res.get("secure_url") or res.get("url"))
        except Exception:
            file.file.seek(0)

    upload_root = Path(settings.upload_dir)
    upload_root.mkdir(parents=True, exist_ok=True)
    ext = Path(file.filename or "photo.jpg").suffix or ".jpg"
    filename = f"{folder}-{int(time.time())}-{uuid.uuid4().hex[:8]}{ext}"
    target = upload_root / filename
    with open(target, "wb") as out:
        out.write(file.file.read())
    return f"/uploads/{filename}"
