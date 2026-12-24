import re
from fastapi import HTTPException


def normalize_indian_phone(raw: str) -> str | None:
    """Return a clean 10-digit Indian mobile number (starting with 6-9), or None if invalid."""
    digits = re.sub(r"\D", "", raw or "")
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if len(digits) == 10 and digits[0] in ("6", "7", "8", "9"):
        return digits
    return None


def validate_indian_phone(raw: str) -> str:
    """Validate and normalize an Indian 10-digit mobile number (stripping spaces/dashes/+91)."""
    normalized = normalize_indian_phone(raw)
    if not normalized:
        raise HTTPException(
            status_code=400,
            detail="Enter a valid 10-digit mobile number starting with 6-9 (no invalid digits).",
        )
    return normalized


def phone_lookup_variants(raw: str) -> list[str]:
    """Return candidate phone strings so users can sign in with or without spaces or +91."""
    trimmed = (raw or "").strip()
    digits = re.sub(r"\D", "", trimmed)
    norm = normalize_indian_phone(trimmed)
    candidates: list[str] = []
    for val in (norm, trimmed, digits, f"+91{norm}" if norm else None, f"91{norm}" if norm else None):
        if val and val not in candidates:
            candidates.append(val)
    return candidates
