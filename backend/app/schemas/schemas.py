import re
from typing import Dict, List, Literal, Optional, Union
from pydantic import BaseModel, Field, field_validator


class LoginRequest(BaseModel):
    identifier: str = Field(min_length=3)
    password: str = Field(min_length=4)


class RefreshRequest(BaseModel):
    refresh_token: str = Field(min_length=10)


class LanguageUpdate(BaseModel):
    preferredLang: Literal["EN", "HI"]


class ChangePasswordRequest(BaseModel):
    currentPassword: str = Field(min_length=4, max_length=128)
    newPassword: str = Field(min_length=6, max_length=128)


class PublicAppointmentCreate(BaseModel):
    customerName: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=10, max_length=20)
    email: Optional[str] = Field(default=None, max_length=160)
    preferredDate: str = Field(min_length=10, max_length=10)
    preferredSlot: str = Field(min_length=2, max_length=40)
    serviceType: Literal["SUIT", "BLAZER", "SHIRT", "TROUSERS", "KURTA", "CUSTOM"]
    notes: Optional[str] = Field(default=None, max_length=500)

    @field_validator("customerName", "phone", "preferredDate", "preferredSlot", "serviceType", mode="before")
    @classmethod
    def _strip_required_str(cls, v):
        return v.strip() if isinstance(v, str) else v

    @field_validator("email", "notes", mode="before")
    @classmethod
    def _clean_optional_str(cls, v):
        if isinstance(v, str):
            trimmed = v.strip()
            return trimmed or None
        return v

    @field_validator("email")
    @classmethod
    def _validate_optional_email(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        lowered = v.lower()
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", lowered):
            raise ValueError("Enter a valid email address")
        return lowered


class PublicEnquiryCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=10, max_length=20)
    email: Optional[str] = Field(default=None, max_length=160)
    subject: str = Field(min_length=2, max_length=160)
    message: str = Field(min_length=5, max_length=1000)

    @field_validator("name", "phone", "subject", "message", mode="before")
    @classmethod
    def _strip_required_str(cls, v):
        return v.strip() if isinstance(v, str) else v

    @field_validator("email", mode="before")
    @classmethod
    def _clean_optional_email(cls, v):
        if isinstance(v, str):
            trimmed = v.strip()
            return trimmed or None
        return v

    @field_validator("email")
    @classmethod
    def _validate_optional_email(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        lowered = v.lower()
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", lowered):
            raise ValueError("Enter a valid email address")
        return lowered


class CustomerCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=8, max_length=20)
    email: Optional[str] = None
    alternatePhone: Optional[str] = None
    address: Optional[str] = None
    notes: Optional[str] = None


class CustomerUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, min_length=8, max_length=20)
    email: Optional[str] = None
    alternatePhone: Optional[str] = None
    address: Optional[str] = None
    notes: Optional[str] = None


class MeasurementCreate(BaseModel):
    customerId: str
    garmentType: str = Field(min_length=2)
    label: str = Field(default="Standard Fit", max_length=120)
    unit: Literal["INCHES", "CM"] = "INCHES"
    measurements: Dict[str, Union[str, float, int]]
    notes: Optional[str] = None


class GarmentOrderInput(BaseModel):
    garmentType: str = Field(min_length=2)
    title: str = Field(min_length=2, max_length=160)
    assignedTailorId: Optional[str] = None
    sourceProfileId: Optional[str] = None
    measurements: Dict[str, Union[str, float, int]]
    unit: Literal["INCHES", "CM"] = "INCHES"
    designNotes: Optional[str] = None
    clothMeters: Optional[float] = Field(default=None, ge=0)
    stitchingCharge: float = Field(ge=0)
    pieceRateAmount: Optional[float] = Field(default=None, ge=0)
    dueDate: str


class FabricOrderInput(BaseModel):
    fabricType: str = Field(min_length=2)
    color: str = Field(min_length=1)
    metersReceived: float = Field(gt=0)
    conditionNotes: Optional[str] = None
    customerAcknowledged: bool = False
    acknowledgedByName: Optional[str] = None


class AdvancePaymentInput(BaseModel):
    amount: float = Field(gt=0)
    method: Literal["CASH", "UPI", "CARD", "BANK_TRANSFER"]
    referenceNo: Optional[str] = None
    notes: Optional[str] = None


class OrderCreate(BaseModel):
    customerId: Optional[str] = None
    customerName: Optional[str] = Field(default=None, max_length=120)
    customerPhone: Optional[str] = Field(default=None, max_length=24)
    customerEmail: Optional[str] = Field(default=None, max_length=160)
    customerAddress: Optional[str] = Field(default="Gaya, Bihar", max_length=500)
    orderDate: Optional[str] = None
    dueDate: str
    priority: Literal["NORMAL", "URGENT"] = "NORMAL"
    discountAmount: float = Field(default=0.0, ge=0)
    discountReason: Optional[str] = None
    notes: Optional[str] = None
    garments: List[GarmentOrderInput] = Field(min_length=1)
    fabrics: List[FabricOrderInput] = Field(default_factory=list)
    advancePayment: Optional[AdvancePaymentInput] = None


class StageUpdateInput(BaseModel):
    toStage: Literal[
        "ORDER_RECEIVED",
        "CUTTING",
        "STITCHING",
        "READY",
        "DELIVERED",
    ]
    notes: Optional[str] = None
    reworkReason: Optional[str] = None
    hasIssue: Optional[bool] = None
    issueNote: Optional[str] = None


class FabricUsageUpdate(BaseModel):
    metersUsed: float = Field(ge=0)
    metersReturned: float = Field(ge=0)
    metersWasted: float = Field(ge=0)
    conditionNotes: Optional[str] = None
    customerAcknowledged: Optional[bool] = None
    acknowledgedByName: Optional[str] = None


class PaymentCreate(BaseModel):
    orderId: str
    entryType: Literal["ADVANCE", "PART", "FINAL", "REFUND"]
    method: Literal["CASH", "UPI", "CARD", "BANK_TRANSFER"]
    amount: float = Field(gt=0)
    referenceNo: Optional[str] = None
    notes: Optional[str] = None


class StaffCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=8, max_length=20)
    email: Optional[str] = None
    password: str = Field(min_length=6)
    role: Literal["MANAGER", "CUTTING_MASTER", "TAILOR"]
    specialty: Optional[str] = None
    preferredLang: Literal["EN", "HI"] = "EN"
    payModel: Literal["SALARY", "PIECE_RATE", "BOTH"] = "BOTH"
    monthlySalary: float = Field(default=0.0, ge=0)
    defaultPieceRate: float = Field(default=0.0, ge=0)


class ExpenseCreate(BaseModel):
    category: Literal["THREAD_TRIMS", "RENT", "ELECTRICITY", "SALARY_PAYOUT", "MAINTENANCE", "OTHER"]
    description: str = Field(min_length=2, max_length=300)
    amount: float = Field(gt=0)
    method: Literal["CASH", "UPI", "BANK_TRANSFER"] = "CASH"
    expenseDate: Optional[str] = None


class ExpenseUpdate(BaseModel):
    category: Optional[Literal["THREAD_TRIMS", "RENT", "ELECTRICITY", "SALARY_PAYOUT", "MAINTENANCE", "OTHER"]] = None
    description: Optional[str] = Field(default=None, min_length=2, max_length=300)
    amount: Optional[float] = Field(default=None, gt=0)
    method: Optional[Literal["CASH", "UPI", "BANK_TRANSFER"]] = None


class OrderUpdate(BaseModel):
    dueDate: Optional[str] = None
    priority: Optional[Literal["NORMAL", "URGENT"]] = None
    status: Optional[Literal["OPEN", "IN_PROGRESS", "READY", "DELIVERED", "CANCELLED"]] = None
    discountAmount: Optional[float] = Field(default=None, ge=0)
    discountReason: Optional[str] = None
    notes: Optional[str] = None


class GarmentUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=160)
    garmentType: Optional[str] = None
    designNotes: Optional[str] = None
    clothMeters: Optional[float] = Field(default=None, ge=0)
    stitchingCharge: Optional[float] = Field(default=None, ge=0)
    pieceRateAmount: Optional[float] = Field(default=None, ge=0)
    dueDate: Optional[str] = None
    assignedTailorId: Optional[str] = None
