from sqlalchemy.orm import Session

from app.core.cache import app_cache
from app.models.models import ShopSettings

SHOP_SETTINGS_CACHE_KEY = "shop:settings:default"


def serialize_shop_settings(s: ShopSettings | None) -> dict:
    if not s:
        return {
            "id": "default",
            "shopName": "Fashion Villa",
            "brandName": "StitchVilla",
            "tagline": "We Make According To Your Choice",
            "phone": "+91 98765 43210",
            "email": "atelier@fashionvilla.in",
            "address": "Near Tower Chauk, Sarai Road, Gaya, Bihar - 823001",
            "hoursJson": '{"monSat":"10:00 AM - 8:30 PM","sun":"11:00 AM - 5:00 PM"}',
            "gstEnabled": False,
            "gstin": "",
            "cgstRate": 2.5,
            "sgstRate": 2.5,
            "managerMaxDiscountPct": 15.0,
            "managerMaxRefundAmt": 1000.0,
            "defaultPayModel": "BOTH",
            "appointmentsOpen": True,
            "showCataloguePrices": True,
            "announcementBanner": "",
            "managerCanViewReports": True,
            "managerCanDeleteOrders": True,
            "tailorCanViewCustomerPhone": True,
            "lockCompletedOrderEdits": False,
            "defaultCuttingMasterId": None,
        }

    return {
        "id": s.id,
        "shopName": s.shop_name,
        "brandName": s.brand_name,
        "tagline": s.tagline,
        "phone": s.phone,
        "email": s.email,
        "address": s.address,
        "hoursJson": s.hours_json,
        "gstEnabled": s.gst_enabled,
        "gstin": s.gstin,
        "cgstRate": s.cgst_rate,
        "sgstRate": s.sgst_rate,
        "managerMaxDiscountPct": s.manager_max_discount_pct,
        "managerMaxRefundAmt": s.manager_max_refund_amt,
        "defaultPayModel": s.default_pay_model,
        "appointmentsOpen": bool(getattr(s, "appointments_open", True)),
        "showCataloguePrices": bool(getattr(s, "show_catalogue_prices", True)),
        "announcementBanner": getattr(s, "announcement_banner", "") or "",
        "managerCanViewReports": bool(getattr(s, "manager_can_view_reports", True)),
        "managerCanDeleteOrders": bool(getattr(s, "manager_can_delete_orders", True)),
        "tailorCanViewCustomerPhone": bool(getattr(s, "tailor_can_view_customer_phone", True)),
        "lockCompletedOrderEdits": bool(getattr(s, "lock_completed_order_edits", False)),
        "defaultCuttingMasterId": getattr(s, "default_cutting_master_id", None) or None,
    }


def get_shop_settings_cached(db: Session) -> dict:
    cached = app_cache.get(SHOP_SETTINGS_CACHE_KEY)
    if cached is not None:
        return cached
    s = db.query(ShopSettings).filter(ShopSettings.id == "default").first()
    return app_cache.set(SHOP_SETTINGS_CACHE_KEY, serialize_shop_settings(s), ttl_seconds=60.0)


def extract_permissions(settings_dict: dict) -> dict:
    return {
        "managerCanViewReports": bool(settings_dict.get("managerCanViewReports", True)),
        "managerCanDeleteOrders": bool(settings_dict.get("managerCanDeleteOrders", True)),
        "tailorCanViewCustomerPhone": bool(settings_dict.get("tailorCanViewCustomerPhone", True)),
        "lockCompletedOrderEdits": bool(settings_dict.get("lockCompletedOrderEdits", False)),
    }


def invalidate_shop_settings_cache() -> None:
    app_cache.delete(SHOP_SETTINGS_CACHE_KEY)
    app_cache.delete("public:info")
