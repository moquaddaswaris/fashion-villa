import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


def new_id() -> str:
    return uuid.uuid4().hex


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ShopSettings(Base):
    __tablename__ = "shop_settings"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default="default")
    shop_name: Mapped[str] = mapped_column(String(120), default="Fashion Villa")
    brand_name: Mapped[str] = mapped_column(String(120), default="StitchVilla")
    tagline: Mapped[str] = mapped_column(String(240), default="We Make According To Your Choice")
    phone: Mapped[str] = mapped_column(String(40), default="+91 98765 43210")
    whatsapp: Mapped[str] = mapped_column(String(40), default="+91 98765 43210")
    email: Mapped[str] = mapped_column(String(120), default="atelier@fashionvilla.in")
    address: Mapped[str] = mapped_column(
        String(300), default="Near Tower Chauk, Sarai Road, Gaya, Bihar - 823001"
    )
    hours_json: Mapped[str] = mapped_column(
        Text, default='{"monSat":"10:00 AM - 8:30 PM","sun":"11:00 AM - 5:00 PM"}'
    )
    gst_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    gstin: Mapped[str] = mapped_column(String(30), default="")
    cgst_rate: Mapped[float] = mapped_column(Float, default=2.5)
    sgst_rate: Mapped[float] = mapped_column(Float, default=2.5)
    manager_max_discount_pct: Mapped[float] = mapped_column(Float, default=15.0)
    manager_max_refund_amt: Mapped[float] = mapped_column(Float, default=1000.0)
    default_pay_model: Mapped[str] = mapped_column(String(20), default="BOTH")
    appointments_open: Mapped[bool] = mapped_column(Boolean, default=True)
    show_catalogue_prices: Mapped[bool] = mapped_column(Boolean, default=True)
    announcement_banner: Mapped[str] = mapped_column(String(280), default="")
    manager_can_view_reports: Mapped[bool] = mapped_column(Boolean, default=True)
    manager_can_delete_orders: Mapped[bool] = mapped_column(Boolean, default=True)
    tailor_can_view_customer_phone: Mapped[bool] = mapped_column(Boolean, default=True)
    lock_completed_order_edits: Mapped[bool] = mapped_column(Boolean, default=False)
    default_cutting_master_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    email: Mapped[str | None] = mapped_column(String(160), unique=True, nullable=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(20), default="TAILOR")
    specialty: Mapped[str | None] = mapped_column(String(160), nullable=True)
    preferred_lang: Mapped[str] = mapped_column(String(5), default="EN")
    pay_model: Mapped[str] = mapped_column(String(20), default="BOTH")
    monthly_salary: Mapped[float] = mapped_column(Float, default=0.0)
    default_piece_rate: Mapped[float] = mapped_column(Float, default=0.0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False)
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    assigned_garments: Mapped[list["OrderGarment"]] = relationship(
        back_populates="assigned_tailor", foreign_keys="OrderGarment.assigned_tailor_id"
    )
    attendances: Mapped[list["Attendance"]] = relationship(
        back_populates="user", foreign_keys="Attendance.user_id"
    )


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    token_jti: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    is_revoked: Mapped[bool] = mapped_column(Boolean, default=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Customer(Base):
    __tablename__ = "customers"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    customer_code: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    email: Mapped[str | None] = mapped_column(String(160), nullable=True)
    alternate_phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    address: Mapped[str | None] = mapped_column(Text, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    photo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False)
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    measurements: Mapped[list["MeasurementProfile"]] = relationship(back_populates="customer")
    orders: Mapped[list["Order"]] = relationship(back_populates="customer")


class MeasurementProfile(Base):
    __tablename__ = "measurement_profiles"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id"), index=True)
    garment_type: Mapped[str] = mapped_column(String(30), index=True)
    label: Mapped[str] = mapped_column(String(120), default="Standard Fit")
    version: Mapped[int] = mapped_column(Integer, default=1)
    unit: Mapped[str] = mapped_column(String(10), default="INCHES")
    measurements_json: Mapped[str] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    recorded_by_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    is_latest: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    customer: Mapped["Customer"] = relationship(back_populates="measurements")
    recorded_by: Mapped["User | None"] = relationship(foreign_keys=[recorded_by_id])


class OrderSequence(Base):
    __tablename__ = "order_sequences"

    year: Mapped[int] = mapped_column(Integer, primary_key=True)
    last_seq: Mapped[int] = mapped_column(Integer, default=0)


class Order(Base):
    __tablename__ = "orders"
    __table_args__ = (
        Index("ix_orders_active_status_created", "is_archived", "status", "created_at"),
    )

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    order_number: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id"), index=True)
    created_by_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    order_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    due_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    status: Mapped[str] = mapped_column(String(20), default="IN_PROGRESS", index=True)
    priority: Mapped[str] = mapped_column(String(20), default="NORMAL")
    subtotal: Mapped[float] = mapped_column(Float, default=0.0)
    discount_amount: Mapped[float] = mapped_column(Float, default=0.0)
    discount_reason: Mapped[str | None] = mapped_column(String(255), nullable=True)
    tax_amount: Mapped[float] = mapped_column(Float, default=0.0)
    total_amount: Mapped[float] = mapped_column(Float, default=0.0)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False)
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    customer: Mapped["Customer"] = relationship(back_populates="orders")
    created_by: Mapped["User"] = relationship(foreign_keys=[created_by_id])
    garments: Mapped[list["OrderGarment"]] = relationship(back_populates="order")
    fabrics: Mapped[list["FabricRecord"]] = relationship(back_populates="order")
    payments: Mapped[list["PaymentLedger"]] = relationship(back_populates="order")


class OrderGarment(Base):
    __tablename__ = "order_garments"
    __table_args__ = (
        Index("ix_garments_order_active_stage", "order_id", "is_archived", "stage"),
        Index("ix_garments_tailor_active_due", "assigned_tailor_id", "is_archived", "due_date"),
        Index("ix_garments_active_stage_due", "is_archived", "stage", "due_date"),
    )

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    order_id: Mapped[str] = mapped_column(ForeignKey("orders.id"), index=True)
    garment_code: Mapped[str] = mapped_column(String(40), unique=True)
    garment_type: Mapped[str] = mapped_column(String(30))
    title: Mapped[str] = mapped_column(String(160))
    assigned_cutting_master_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    assigned_tailor_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    source_profile_id: Mapped[str | None] = mapped_column(
        ForeignKey("measurement_profiles.id"), nullable=True
    )
    measurement_snapshot_json: Mapped[str] = mapped_column(Text)
    design_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    stitching_charge: Mapped[float] = mapped_column(Float, default=0.0)
    piece_rate_amount: Mapped[float] = mapped_column(Float, default=0.0)
    due_date: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    stage: Mapped[str] = mapped_column(String(32), default="ORDER_RECEIVED", index=True)
    has_issue: Mapped[bool] = mapped_column(Boolean, default=False)
    issue_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    rework_count: Mapped[int] = mapped_column(Integer, default=0)
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    order: Mapped["Order"] = relationship(back_populates="garments")
    assigned_cutting_master: Mapped["User | None"] = relationship(
        foreign_keys=[assigned_cutting_master_id]
    )
    assigned_tailor: Mapped["User | None"] = relationship(
        back_populates="assigned_garments", foreign_keys=[assigned_tailor_id]
    )
    stage_logs: Mapped[list["StageLog"]] = relationship(
        back_populates="garment", order_by="StageLog.created_at.desc()"
    )


class StageLog(Base):
    __tablename__ = "stage_logs"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    garment_id: Mapped[str] = mapped_column(ForeignKey("order_garments.id"), index=True)
    from_stage: Mapped[str | None] = mapped_column(String(32), nullable=True)
    to_stage: Mapped[str] = mapped_column(String(32))
    changed_by_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_rework: Mapped[bool] = mapped_column(Boolean, default=False)
    rework_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    garment: Mapped["OrderGarment"] = relationship(back_populates="stage_logs")
    changed_by: Mapped["User"] = relationship(foreign_keys=[changed_by_id])


class FabricRecord(Base):
    __tablename__ = "fabric_records"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    order_id: Mapped[str] = mapped_column(ForeignKey("orders.id"), index=True)
    garment_id: Mapped[str | None] = mapped_column(ForeignKey("order_garments.id"), nullable=True)
    fabric_type: Mapped[str] = mapped_column(String(120))
    color: Mapped[str] = mapped_column(String(80))
    meters_received: Mapped[float] = mapped_column(Float)
    meters_used: Mapped[float] = mapped_column(Float, default=0.0)
    meters_returned: Mapped[float] = mapped_column(Float, default=0.0)
    meters_wasted: Mapped[float] = mapped_column(Float, default=0.0)
    condition_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    photo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    customer_acknowledged: Mapped[bool] = mapped_column(Boolean, default=False)
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    acknowledged_by_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    recorded_by_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    order: Mapped["Order"] = relationship(back_populates="fabrics")
    recorded_by: Mapped["User"] = relationship(foreign_keys=[recorded_by_id])


class PaymentLedger(Base):
    __tablename__ = "payment_ledger"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    receipt_number: Mapped[str] = mapped_column(String(30), unique=True)
    order_id: Mapped[str] = mapped_column(ForeignKey("orders.id"), index=True)
    entry_type: Mapped[str] = mapped_column(String(30))
    method: Mapped[str] = mapped_column(String(20))
    amount: Mapped[float] = mapped_column(Float)
    reference_no: Mapped[str | None] = mapped_column(String(120), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    recorded_by_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    approved_by_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)

    order: Mapped["Order"] = relationship(back_populates="payments")
    recorded_by: Mapped["User"] = relationship(foreign_keys=[recorded_by_id])
    approved_by: Mapped["User | None"] = relationship(foreign_keys=[approved_by_id])


class Attendance(Base):
    __tablename__ = "attendances"
    __table_args__ = (UniqueConstraint("user_id", "date", name="uq_attendance_user_date"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    date: Mapped[str] = mapped_column(String(12))
    status: Mapped[str] = mapped_column(String(20), default="PRESENT")
    check_in: Mapped[str | None] = mapped_column(String(12), nullable=True)
    check_out: Mapped[str | None] = mapped_column(String(12), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    recorded_by_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    user: Mapped["User"] = relationship(back_populates="attendances", foreign_keys=[user_id])


class Expense(Base):
    __tablename__ = "expenses"
    __table_args__ = (Index("ix_expenses_active_date", "is_archived", "expense_date"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    category: Mapped[str] = mapped_column(String(40))
    description: Mapped[str] = mapped_column(String(300))
    amount: Mapped[float] = mapped_column(Float)
    method: Mapped[str] = mapped_column(String(20), default="CASH")
    expense_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    recorded_by_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False)
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    recorded_by: Mapped["User"] = relationship(foreign_keys=[recorded_by_id])


class Appointment(Base):
    __tablename__ = "appointments"
    __table_args__ = (Index("ix_appointments_status_created", "status", "created_at"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    customer_name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(30))
    email: Mapped[str | None] = mapped_column(String(160), nullable=True)
    preferred_date: Mapped[str] = mapped_column(String(20))
    preferred_slot: Mapped[str] = mapped_column(String(40))
    service_type: Mapped[str] = mapped_column(String(40))
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="PENDING")
    linked_customer_id: Mapped[str | None] = mapped_column(ForeignKey("customers.id"), nullable=True)
    handled_by_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    linked_customer: Mapped["Customer | None"] = relationship(foreign_keys=[linked_customer_id])
    handled_by: Mapped["User | None"] = relationship(foreign_keys=[handled_by_id])


class Enquiry(Base):
    __tablename__ = "enquiries"
    __table_args__ = (Index("ix_enquiries_status_created", "status", "created_at"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(30))
    email: Mapped[str | None] = mapped_column(String(160), nullable=True)
    subject: Mapped[str] = mapped_column(String(160))
    message: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="NEW")
    linked_customer_id: Mapped[str | None] = mapped_column(ForeignKey("customers.id"), nullable=True)
    handled_by_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    linked_customer: Mapped["Customer | None"] = relationship(foreign_keys=[linked_customer_id])
    handled_by: Mapped["User | None"] = relationship(foreign_keys=[handled_by_id])


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    actor_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    actor_role: Mapped[str] = mapped_column(String(20))
    action: Mapped[str] = mapped_column(String(60))
    entity_type: Mapped[str] = mapped_column(String(50), index=True)
    entity_id: Mapped[str] = mapped_column(String(64), index=True)
    summary: Mapped[str] = mapped_column(Text)
    before_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    after_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)

    actor: Mapped["User"] = relationship(foreign_keys=[actor_id])


class NotificationLog(Base):
    __tablename__ = "notification_logs"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    channel: Mapped[str] = mapped_column(String(20))  # WHATSAPP | EMAIL | SMS
    recipient: Mapped[str] = mapped_column(String(160))
    event_type: Mapped[str] = mapped_column(String(60))
    message: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(30), default="QUEUED_SANDBOX")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class CatalogueItem(Base):
    __tablename__ = "catalogue_items"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    title: Mapped[str] = mapped_column(String(160))
    category: Mapped[str] = mapped_column(String(40), index=True)  # SHIRT | TROUSERS | BLAZER | SUIT | KURTA
    description: Mapped[str] = mapped_column(Text)
    fabric_suggestion: Mapped[str | None] = mapped_column(String(160), nullable=True)
    starting_price: Mapped[float] = mapped_column(Float, default=1200.0)
    turnaround_days: Mapped[int] = mapped_column(Integer, default=6)
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=True)
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False)
    created_by_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

