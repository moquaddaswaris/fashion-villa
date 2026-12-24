from typing import Dict, List, Any

ROLES = ("OWNER", "MANAGER", "CUTTING_MASTER", "TAILOR", "CUSTOMER")

GARMENT_STAGES = [
    "ORDER_RECEIVED",
    "CUTTING",
    "STITCHING",
    "READY",
    "DELIVERED",
]

STAGE_META: Dict[str, Dict[str, Any]] = {
    "ORDER_RECEIVED": {"en": "Order Received", "hi": "ऑर्डर प्राप्त", "order": 1},
    "CUTTING": {"en": "Cutting", "hi": "कटिंग", "order": 2},
    "STITCHING": {"en": "Stitching", "hi": "सिलाई", "order": 3},
    "READY": {"en": "Ready", "hi": "तैयार", "order": 4},
    "DELIVERED": {"en": "Delivered", "hi": "डिलीवर किया गया", "order": 5},
}

MEASUREMENT_TEMPLATES: List[Dict[str, Any]] = [
    {
        "garmentType": "SHIRT",
        "en": "Shirt / Formal Shirt",
        "hi": "शर्ट / कमीज़",
        "defaultPrice": 850.0,
        "defaultPieceRate": 280.0,
        "fields": [
            {"key": "length", "en": "Length", "hi": "लंबाई", "placeholder": "28.5"},
            {"key": "chest", "en": "Chest", "hi": "सीना", "placeholder": "40"},
            {"key": "waist", "en": "Waist / Stomach", "hi": "कमर / पेट", "placeholder": "36"},
            {"key": "shoulder", "en": "Shoulder", "hi": "कंधा", "placeholder": "18"},
            {"key": "sleeve", "en": "Sleeve Length", "hi": "आस्तीन", "placeholder": "24.5"},
            {"key": "cuff", "en": "Cuff", "hi": "कफ", "placeholder": "9"},
            {"key": "collar", "en": "Collar / Neck", "hi": "कॉलर / गला", "placeholder": "15.5"},
        ],
    },
    {
        "garmentType": "TROUSERS",
        "en": "Trousers / Pants",
        "hi": "पैंट / ट्राउज़र",
        "defaultPrice": 950.0,
        "defaultPieceRate": 320.0,
        "fields": [
            {"key": "length", "en": "Outseam Length", "hi": "लंबाई", "placeholder": "40"},
            {"key": "waist", "en": "Waist", "hi": "कमर", "placeholder": "34"},
            {"key": "hip", "en": "Hip / Seat", "hi": "हिप / सीट", "placeholder": "40"},
            {"key": "thigh", "en": "Thigh", "hi": "जांघ", "placeholder": "24"},
            {"key": "knee", "en": "Knee", "hi": "घुटना", "placeholder": "17"},
            {"key": "bottom", "en": "Bottom / Mori", "hi": "मोहरी", "placeholder": "14.5"},
            {"key": "crotch", "en": "Rise / Fork", "hi": "आसन", "placeholder": "11.5"},
        ],
    },
    {
        "garmentType": "KURTA",
        "en": "Kurta / Ethnic Tunic",
        "hi": "कुर्ता",
        "defaultPrice": 1100.0,
        "defaultPieceRate": 380.0,
        "fields": [
            {"key": "length", "en": "Kurta Length", "hi": "लंबाई", "placeholder": "42"},
            {"key": "chest", "en": "Chest", "hi": "सीना", "placeholder": "40"},
            {"key": "waist", "en": "Waist", "hi": "कमर", "placeholder": "37"},
            {"key": "hip", "en": "Hip / Daman", "hi": "हिप / दामन", "placeholder": "42"},
            {"key": "shoulder", "en": "Shoulder", "hi": "कंधा", "placeholder": "18"},
            {"key": "sleeve", "en": "Sleeve", "hi": "आस्तीन", "placeholder": "24"},
            {"key": "neck", "en": "Neck / Collar", "hi": "गला", "placeholder": "15.5"},
        ],
    },
    {
        "garmentType": "BLAZER",
        "en": "Blazer / Sport Coat",
        "hi": "ब्लेज़र / कोट",
        "defaultPrice": 3200.0,
        "defaultPieceRate": 1050.0,
        "fields": [
            {"key": "jacketLength", "en": "Jacket Length", "hi": "कोट लंबाई", "placeholder": "29.5"},
            {"key": "chest", "en": "Chest", "hi": "सीना", "placeholder": "40"},
            {"key": "waist", "en": "Waist", "hi": "कमर", "placeholder": "35"},
            {"key": "shoulder", "en": "Shoulder", "hi": "कंधा", "placeholder": "18.5"},
            {"key": "sleeve", "en": "Sleeve", "hi": "आस्तीन", "placeholder": "25"},
            {"key": "bicep", "en": "Bicep", "hi": "बाजू", "placeholder": "14"},
        ],
    },
    {
        "garmentType": "SUIT",
        "en": "2-Piece / 3-Piece Suit",
        "hi": "सूट / कोट-पैंट",
        "defaultPrice": 4500.0,
        "defaultPieceRate": 1500.0,
        "fields": [
            {"key": "jacketLength", "en": "Jacket Length", "hi": "कोट लंबाई", "placeholder": "29.5"},
            {"key": "chest", "en": "Chest", "hi": "सीना", "placeholder": "40"},
            {"key": "waist", "en": "Waist", "hi": "कमर", "placeholder": "35"},
            {"key": "shoulder", "en": "Shoulder", "hi": "कंधा", "placeholder": "18.5"},
            {"key": "sleeve", "en": "Sleeve", "hi": "आस्तीन", "placeholder": "25"},
            {"key": "trouserLength", "en": "Trouser Length", "hi": "पैंट लंबाई", "placeholder": "40"},
            {"key": "trouserWaist", "en": "Trouser Waist", "hi": "पैंट कमर", "placeholder": "34"},
            {"key": "trouserBottom", "en": "Trouser Bottom", "hi": "मोहरी", "placeholder": "14.5"},
        ],
    },
    {
        "garmentType": "CUSTOM",
        "en": "Custom Garment",
        "hi": "कस्टम परिधान",
        "defaultPrice": 1000.0,
        "defaultPieceRate": 350.0,
        "fields": [
            {"key": "length", "en": "Length", "hi": "लंबाई", "placeholder": "30"},
            {"key": "chest", "en": "Chest / Bust", "hi": "सीना", "placeholder": "38"},
            {"key": "waist", "en": "Waist", "hi": "कमर", "placeholder": "32"},
            {"key": "hip", "en": "Hip", "hi": "हिप", "placeholder": "39"},
            {"key": "shoulder", "en": "Shoulder", "hi": "कंधा", "placeholder": "16"},
            {"key": "sleeve", "en": "Sleeve", "hi": "आस्तीन", "placeholder": "22"},
        ],
    },
]


def get_template(garment_type: str) -> Dict[str, Any]:
    for tpl in MEASUREMENT_TEMPLATES:
        if tpl["garmentType"] == garment_type:
            return tpl
    return MEASUREMENT_TEMPLATES[-1]


def get_stage_index(stage: str) -> int:
    try:
        return GARMENT_STAGES.index(stage)
    except ValueError:
        return -1


def compute_ledger_summary(total_amount: float, payments: List[Any]) -> Dict[str, float]:
    gross_paid = 0.0
    refunded = 0.0
    cash_net = 0.0
    upi_net = 0.0
    other_net = 0.0

    for p in payments:
        entry_type = p.entry_type if hasattr(p, "entry_type") else p["entryType"]
        method = p.method if hasattr(p, "method") else p["method"]
        amount = float(p.amount if hasattr(p, "amount") else p["amount"])

        if entry_type == "REFUND":
            refunded += amount
            if method == "CASH":
                cash_net -= amount
            elif method == "UPI":
                upi_net -= amount
            else:
                other_net -= amount
        elif entry_type == "DISCOUNT_ADJUSTMENT":
            continue
        else:
            gross_paid += amount
            if method == "CASH":
                cash_net += amount
            elif method == "UPI":
                upi_net += amount
            else:
                other_net += amount

    net_paid = max(0.0, round(gross_paid - refunded, 2))
    balance_due = max(0.0, round(total_amount - net_paid, 2))
    return {
        "grossPaid": round(gross_paid, 2),
        "refunded": round(refunded, 2),
        "netPaid": net_paid,
        "balanceDue": balance_due,
        "cashNet": round(cash_net, 2),
        "upiNet": round(upi_net, 2),
        "otherNet": round(other_net, 2),
    }
