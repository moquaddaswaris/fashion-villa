import json
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password
from app.models.models import (
    Appointment,
    AuditLog,
    CatalogueItem,
    Customer,
    Enquiry,
    Expense,
    FabricRecord,
    MeasurementProfile,
    NotificationLog,
    Order,
    OrderGarment,
    OrderSequence,
    PaymentLedger,
    ShopSettings,
    StageLog,
    User,
)


def seed_catalogue(db: Session) -> None:
    existing_items = {row.title: row for row in db.query(CatalogueItem).all()}
    existing_titles = set(existing_items.keys())
    samples = [
        CatalogueItem(
            title="Formal Shirt",
            category="SHIRT",
            description="Crisp office or casual shirt stitched for a comfortable daily fit.",
            fabric_suggestion="2.25m Shirt Cloth (Cotton / Linen)",
            starting_price=850.0,
            turnaround_days=4,
            image_url="/catalogue/shirt-formal.webp",
            is_featured=True,
        ),
        CatalogueItem(
            title="Casual Mandarin Shirt",
            category="SHIRT",
            description="Light summer shirt with simple stand collar and neat button finish.",
            fabric_suggestion="2.25m Linen or Cotton Cloth",
            starting_price=950.0,
            turnaround_days=4,
            image_url="/catalogue/shirt-formal.webp",
            is_featured=False,
        ),
        CatalogueItem(
            title="Pleated Formal Pant",
            category="TROUSERS",
            description="Classic pleated pant stitched for clean fall and comfortable waist fit.",
            fabric_suggestion="1.35m Pant Cloth",
            starting_price=1250.0,
            turnaround_days=5,
            image_url="/catalogue/trousers-gurkha.webp",
            is_featured=True,
        ),
        CatalogueItem(
            title="Formal / Casual Trouser",
            category="TROUSERS",
            description="Simple flat-front pant tailored for office, travel, and daily wear.",
            fabric_suggestion="1.30m Cotton or Suiting Cloth",
            starting_price=950.0,
            turnaround_days=4,
            image_url="/catalogue/trousers-gurkha.webp",
            is_featured=False,
        ),
        CatalogueItem(
            title="Tailored Blazer / Coat",
            category="BLAZER",
            description="Smart single-breasted coat for office, parties, and formal occasions.",
            fabric_suggestion="2.10m Coat Cloth",
            starting_price=3200.0,
            turnaround_days=6,
            image_url="/catalogue/blazer-navy.webp",
            is_featured=True,
        ),
        CatalogueItem(
            title="2-Piece Suit",
            category="SUIT",
            description="Classic tailored coat and matching pant set stitched to your exact fit.",
            fabric_suggestion="3.50m Suit Cloth",
            starting_price=4500.0,
            turnaround_days=7,
            image_url="/catalogue/suit-bespoke.webp",
            is_featured=True,
        ),
        CatalogueItem(
            title="3-Piece Suit",
            category="SUIT",
            description="Full coat, waistcoat, and matching pant with trial fitting for weddings and events.",
            fabric_suggestion="4.25m Suit Cloth",
            starting_price=5800.0,
            turnaround_days=9,
            image_url="/catalogue/suit-3piece.webp",
            is_featured=True,
        ),
        CatalogueItem(
            title="Safari Suit",
            category="SAFARI",
            description="Classic shirt-style safari jacket with pocket detailing and matching pant.",
            fabric_suggestion="3.25m Suiting Cloth",
            starting_price=2200.0,
            turnaround_days=5,
            image_url="/catalogue/safari-suit.webp",
            is_featured=True,
        ),
        CatalogueItem(
            title="Kurta & Bandhgala",
            category="KURTA",
            description="Comfortable festive or daily wear kurta and bandhgala set.",
            fabric_suggestion="2.75m Kurta Cloth (Cotton / Silk)",
            starting_price=1100.0,
            turnaround_days=5,
            image_url="/catalogue/kurta-bandhgala.webp",
            is_featured=True,
        ),
        CatalogueItem(
            title="Tailored Cotton Pyjama",
            category="PYJAMA",
            description="Simple straight-fit or chooridar cotton pyjama with comfortable waist fit.",
            fabric_suggestion="2.00m Cotton Cloth",
            starting_price=550.0,
            turnaround_days=3,
            image_url="/catalogue/pyjama-tailored.webp",
            is_featured=True,
        ),
        CatalogueItem(
            title="Waistcoat & Other Items",
            category="OTHER",
            description="Nehru jacket, Modi coat, Sherwani, or custom outfit and alteration work.",
            fabric_suggestion="1.60m Jacket / Custom Cloth",
            starting_price=1500.0,
            turnaround_days=5,
            image_url="/catalogue/waistcoat-other.webp",
            is_featured=True,
        ),
    ]
    changed = False
    existing_suit_3pc = existing_items.get("Charcoal 3-Piece Ceremonial Suit")
    if existing_suit_3pc and existing_suit_3pc.image_url != "/catalogue/suit-3piece.webp":
        existing_suit_3pc.image_url = "/catalogue/suit-3piece.webp"
        existing_suit_3pc.is_featured = True
        changed = True
    new_items = [s for s in samples if s.title not in existing_titles]
    if new_items:
        db.add_all(new_items)
        changed = True
    if changed:
        db.commit()


def seed_database(db: Session) -> None:
    if not db.query(ShopSettings).filter(ShopSettings.id == "default").first():
        db.add(ShopSettings(id="default"))

    seed_catalogue(db)

    if db.query(User).count() > 0:
        return

    owner = User(
        name="Azmat Shah Warsi",
        phone="7979071025",
        email="azmat@fashionvilla.in",
        password_hash=hash_password("azmatshah@fv"),
        role="OWNER",
        specialty="Shop Owner",
        preferred_lang="EN",
        pay_model="SALARY",
    )
    owner2 = User(
        name="Moquaddas Tanweer Waris",
        phone="9798966505",
        email="moquaddaswaris@gmail.com",
        password_hash=hash_password("moquaddas@fv"),
        role="OWNER",
        specialty="Shop Owner",
        preferred_lang="EN",
        pay_model="SALARY",
    )
    manager = User(
        name="Priya Sharma",
        phone="9835200005",
        email="manager@fashionvilla.in",
        password_hash=hash_password("manager@fv26"),
        role="MANAGER",
        specialty="Front Desk & Client Fitting",
        preferred_lang="EN",
        pay_model="SALARY",
        monthly_salary=28000,
    )
    tailor1 = User(
        name="Imran Khan",
        phone="9835200001",
        email="imran@fashionvilla.in",
        password_hash=hash_password("imran@fv26"),
        role="TAILOR",
        specialty="Suits & Blazers",
        preferred_lang="HI",
        pay_model="BOTH",
        monthly_salary=14000,
        default_piece_rate=350,
    )
    tailor2 = User(
        name="Salim Ansari",
        phone="9835200003",
        email="salim@fashionvilla.in",
        password_hash=hash_password("salim@fv26"),
        role="TAILOR",
        specialty="Formal Shirts Master",
        preferred_lang="HI",
        pay_model="PIECE_RATE",
        default_piece_rate=450,
    )
    tailor3 = User(
        name="Ramesh Sharma",
        phone="9835200002",
        email="ramesh@fashionvilla.in",
        password_hash=hash_password("ramesh@fv26"),
        role="TAILOR",
        specialty="Kurtas & Trousers",
        preferred_lang="HI",
        pay_model="BOTH",
        monthly_salary=12000,
        default_piece_rate=380,
    )
    tailor4 = User(
        name="Firoz Alam",
        phone="9835200004",
        email="firoz@fashionvilla.in",
        password_hash=hash_password("firoz@fv26"),
        role="TAILOR",
        specialty="Trousers & Cutting",
        preferred_lang="HI",
        pay_model="PIECE_RATE",
        default_piece_rate=360,
    )
    db.add_all([owner, owner2, manager, tailor1, tailor2, tailor3, tailor4])
    db.flush()

    c1 = Customer(
        customer_code="CUS-2026-0001",
        name="Vikramaditya Singh",
        phone="9829011223",
        address="Tower Chauk, Gaya, Bihar",
        notes="Prefers slim Italian cut with soft collar",
    )
    c2 = Customer(
        customer_code="CUS-2026-0002",
        name="Kabir Rathore",
        phone="9829044556",
        address="Civil Lines, Gaya, Bihar",
        notes="Wedding reception bandhgala & blazer client",
    )
    c3 = Customer(
        customer_code="CUS-2026-0003",
        name="Dr. Arvind Mehta",
        phone="9829077889",
        address="Station Road, Gaya, Bihar",
    )
    c4 = Customer(
        customer_code="CUS-2026-0004",
        name="Siddharth Nair",
        phone="9829099001",
        address="AP Colony, Gaya, Bihar",
    )
    db.add_all([c1, c2, c3, c4])
    db.flush()

    m1_v1 = MeasurementProfile(
        customer_id=c1.id,
        garment_type="SUIT",
        label="Classic 2-Piece Suit",
        version=1,
        unit="INCHES",
        measurements_json=json.dumps(
            {"jacketLength": 29.5, "chest": 40, "waist": 35, "shoulder": 18.25, "sleeve": 24.5, "trouserLength": 40.5, "trouserWaist": 34, "trouserBottom": 14.5}
        ),
        recorded_by_id=manager.id,
        is_latest=False,
    )
    m1_v2 = MeasurementProfile(
        customer_id=c1.id,
        garment_type="SUIT",
        label="Updated Wedding Suit",
        version=2,
        unit="INCHES",
        measurements_json=json.dumps(
            {"jacketLength": 29.5, "chest": 41, "waist": 35.5, "shoulder": 18.5, "sleeve": 24.5, "trouserLength": 40.5, "trouserWaist": 34.5, "trouserBottom": 14.5}
        ),
        notes="Added 1 inch chest ease for winter layering",
        recorded_by_id=manager.id,
        is_latest=True,
    )
    m2 = MeasurementProfile(
        customer_id=c2.id,
        garment_type="BLAZER",
        label="Slim Notch-Lapel Blazer",
        version=1,
        unit="INCHES",
        measurements_json=json.dumps(
            {"jacketLength": 29.5, "chest": 40, "waist": 35, "shoulder": 18.5, "sleeve": 25, "bicep": 14}
        ),
        recorded_by_id=manager.id,
        is_latest=True,
    )
    m3 = MeasurementProfile(
        customer_id=c3.id,
        garment_type="SHIRT",
        label="Linen Comfort Fit",
        version=1,
        unit="INCHES",
        measurements_json=json.dumps(
            {"length": 29, "chest": 42, "waist": 39, "shoulder": 19, "sleeve": 25, "cuff": 9.5, "collar": 16}
        ),
        recorded_by_id=manager.id,
        is_latest=True,
    )
    m4 = MeasurementProfile(
        customer_id=c4.id,
        garment_type="KURTA",
        label="Festive Bandhgala Kurta",
        version=1,
        unit="INCHES",
        measurements_json=json.dumps(
            {"length": 42, "chest": 40, "waist": 37, "hip": 42, "shoulder": 18, "sleeve": 24, "neck": 15.5}
        ),
        recorded_by_id=manager.id,
        is_latest=True,
    )
    db.add_all([m1_v1, m1_v2, m2, m3, m4])
    db.flush()

    now = datetime.now(timezone.utc)
    day = lambda d: now + timedelta(days=d)  # noqa: E731
    db.add(OrderSequence(year=now.year, last_seq=4))

    o1 = Order(
        order_number="26FV0001",
        customer_id=c1.id,
        created_by_id=manager.id,
        order_date=day(-5),
        due_date=day(4),
        status="IN_PROGRESS",
        priority="URGENT",
        subtotal=5450,
        discount_amount=250,
        discount_reason="Loyal patron discount",
        total_amount=5200,
        notes="Reception suit + crisp Giza cotton shirt",
    )
    db.add(o1)
    db.flush()

    o1g1 = OrderGarment(
        order_id=o1.id,
        garment_code="26FV0001-G1",
        garment_type="SUIT",
        title="Midnight Navy 2-Piece Suit",
        assigned_tailor_id=tailor1.id,
        source_profile_id=m1_v2.id,
        measurement_snapshot_json=json.dumps(
            {"garmentType": "SUIT", "templateLabel": "2-Piece / 3-Piece Suit", "unit": "INCHES", "capturedAt": day(-5).isoformat(), "measurements": json.loads(m1_v2.measurements_json)}
        ),
        design_notes="Peak lapel, double vent, horn buttons",
        stitching_charge=4500,
        piece_rate_amount=1500,
        due_date=day(4),
        stage="STITCHING",
    )
    o1g2 = OrderGarment(
        order_id=o1.id,
        garment_code="26FV0001-G2",
        garment_type="SHIRT",
        title="Giza Cotton French-Cuff Shirt",
        assigned_tailor_id=tailor1.id,
        measurement_snapshot_json=json.dumps(
            {"garmentType": "SHIRT", "templateLabel": "Shirt / Formal Shirt", "unit": "INCHES", "capturedAt": day(-5).isoformat(), "measurements": {"length": 28.5, "chest": 40.5, "waist": 35.5, "shoulder": 18.5, "sleeve": 24.5, "cuff": 9, "collar": 15.5}}
        ),
        design_notes="French cuffs with concealed placket",
        stitching_charge=950,
        piece_rate_amount=300,
        due_date=day(3),
        stage="CUTTING",
    )
    db.add_all([o1g1, o1g2])
    db.add(
        FabricRecord(
            order_id=o1.id,
            fabric_type="Raymond Super 120s Wool Blend",
            color="Midnight Navy",
            meters_received=3.5,
            meters_used=3.1,
            meters_returned=0.25,
            meters_wasted=0.15,
            condition_notes="Selvedge intact, clean fabric roll",
            customer_acknowledged=True,
            acknowledged_at=day(-5),
            acknowledged_by_name=c1.name,
            recorded_by_id=manager.id,
        )
    )
    db.add(
        PaymentLedger(
            receipt_number="RCP-2026-0001",
            order_id=o1.id,
            entry_type="ADVANCE",
            method="UPI",
            amount=2500,
            reference_no="UPI-4092817362",
            notes="Advance via PhonePe",
            recorded_by_id=manager.id,
        )
    )

    # Order 2 (Delayed + Rework)
    o2 = Order(
        order_number="26FV0002",
        customer_id=c2.id,
        created_by_id=manager.id,
        order_date=day(-8),
        due_date=day(-1),
        status="IN_PROGRESS",
        priority="URGENT",
        subtotal=5000,
        total_amount=5000,
        notes="Wedding Blazer & Bandhgala Suit",
    )
    db.add(o2)
    db.flush()

    o2g1 = OrderGarment(
        order_id=o2.id,
        garment_code="26FV0002-G1",
        garment_type="KURTA",
        title="Raw Silk Bandhgala Kurta",
        assigned_tailor_id=tailor2.id,
        source_profile_id=m2.id,
        measurement_snapshot_json=json.dumps(
            {"garmentType": "KURTA", "templateLabel": "Kurta / Ethnic Tunic", "unit": "INCHES", "capturedAt": day(-8).isoformat(), "measurements": {"length": 41, "chest": 40, "waist": 36, "hip": 41, "shoulder": 18, "sleeve": 24, "neck": 15.5}}
        ),
        design_notes="Mandarin collar with horn buttons and concealed placket",
        stitching_charge=1200,
        piece_rate_amount=450,
        due_date=day(-1),
        stage="STITCHING",
        rework_count=1,
        has_issue=True,
        issue_note="Customer requested 0.5 inch tighter sleeve round during trial",
    )
    o2g2 = OrderGarment(
        order_id=o2.id,
        garment_code="26FV0002-G2",
        garment_type="BLAZER",
        title="Midnight Velvet Reception Blazer",
        assigned_tailor_id=tailor2.id,
        measurement_snapshot_json=json.dumps(
            {"garmentType": "BLAZER", "templateLabel": "Blazer / Sport Coat", "unit": "INCHES", "capturedAt": day(-8).isoformat(), "measurements": json.loads(m2.measurements_json)}
        ),
        design_notes="Satin peak lapel with double vent and welt pocket",
        stitching_charge=3800,
        piece_rate_amount=1200,
        due_date=day(2),
        stage="READY",
    )
    db.add_all([o2g1, o2g2])
    db.flush()
    db.add(
        StageLog(
            garment_id=o2g1.id,
            from_stage="READY",
            to_stage="STITCHING",
            changed_by_id=manager.id,
            is_rework=True,
            rework_reason="Sleeve round needs 0.5 inch tapering after trial",
        )
    )
    db.add(
        FabricRecord(
            order_id=o2.id,
            fabric_type="Italian Super 120s Velvet + Raw Silk",
            color="Midnight Navy & Charcoal",
            meters_received=6.5,
            meters_used=5.9,
            meters_returned=0.4,
            meters_wasted=0.2,
            condition_notes="Fine nap direction marked; clean roll",
            customer_acknowledged=True,
            acknowledged_at=day(-8),
            acknowledged_by_name=c2.name,
            recorded_by_id=manager.id,
        )
    )
    db.add(
        PaymentLedger(
            receipt_number="RCP-2026-0002",
            order_id=o2.id,
            entry_type="ADVANCE",
            method="CASH",
            amount=3000,
            notes="Cash advance at counter",
            recorded_by_id=manager.id,
        )
    )

    # Order 3 (Ready)
    o3 = Order(
        order_number="26FV0003",
        customer_id=c3.id,
        created_by_id=owner.id,
        order_date=day(-6),
        due_date=day(1),
        status="READY",
        subtotal=1950,
        total_amount=1950,
    )
    db.add(o3)
    db.flush()
    db.add_all(
        [
            OrderGarment(
                order_id=o3.id,
                garment_code="26FV0003-G1",
                garment_type="SHIRT",
                title="Ivory Pure Linen Shirt",
                assigned_tailor_id=tailor1.id,
                source_profile_id=m3.id,
                measurement_snapshot_json=json.dumps(
                    {"garmentType": "SHIRT", "templateLabel": "Shirt / Formal Shirt", "unit": "INCHES", "capturedAt": day(-6).isoformat(), "measurements": json.loads(m3.measurements_json)}
                ),
                stitching_charge=850,
                piece_rate_amount=280,
                due_date=day(1),
                stage="READY",
            ),
            OrderGarment(
                order_id=o3.id,
                garment_code="26FV0003-G2",
                garment_type="KURTA",
                title="Festive Khadi Kurta",
                assigned_tailor_id=tailor3.id,
                measurement_snapshot_json=json.dumps(
                    {"garmentType": "KURTA", "templateLabel": "Kurta / Ethnic Tunic", "unit": "INCHES", "capturedAt": day(-6).isoformat(), "measurements": {"length": 42, "chest": 42, "waist": 39, "hip": 43, "shoulder": 19, "sleeve": 25, "neck": 16}}
                ),
                stitching_charge=1100,
                piece_rate_amount=380,
                due_date=day(1),
                stage="READY",
            ),
            FabricRecord(
                order_id=o3.id,
                fabric_type="Belgian Linen + Khadi Cotton",
                color="Ivory & Sand",
                meters_received=5.0,
                meters_used=4.5,
                meters_returned=0.35,
                meters_wasted=0.15,
                customer_acknowledged=True,
                acknowledged_at=day(-6),
                acknowledged_by_name=c3.name,
                recorded_by_id=owner.id,
            ),
            PaymentLedger(
                receipt_number="RCP-2026-0003",
                order_id=o3.id,
                entry_type="ADVANCE",
                method="UPI",
                amount=1000,
                reference_no="UPI-9988112233",
                recorded_by_id=owner.id,
            ),
        ]
    )

    # Order 4 (Delivered)
    o4 = Order(
        order_number="26FV0004",
        customer_id=c4.id,
        created_by_id=manager.id,
        order_date=day(-10),
        due_date=day(-2),
        status="DELIVERED",
        subtotal=1400,
        total_amount=1400,
    )
    db.add(o4)
    db.flush()
    db.add_all(
        [
            OrderGarment(
                order_id=o4.id,
                garment_code="26FV0004-G1",
                garment_type="KURTA",
                title="Chanderi Silk Festive Kurta",
                assigned_tailor_id=tailor3.id,
                source_profile_id=m4.id,
                measurement_snapshot_json=json.dumps(
                    {"garmentType": "KURTA", "templateLabel": "Kurta / Ethnic Tunic", "unit": "INCHES", "capturedAt": day(-10).isoformat(), "measurements": json.loads(m4.measurements_json)}
                ),
                stitching_charge=1400,
                piece_rate_amount=480,
                due_date=day(-2),
                stage="DELIVERED",
            ),
            PaymentLedger(
                receipt_number="RCP-2026-0004",
                order_id=o4.id,
                entry_type="ADVANCE",
                method="CASH",
                amount=700,
                recorded_by_id=manager.id,
                created_at=day(-10),
            ),
            PaymentLedger(
                receipt_number="RCP-2026-0005",
                order_id=o4.id,
                entry_type="FINAL",
                method="UPI",
                amount=700,
                reference_no="UPI-5544332211",
                notes="Final settlement on delivery",
                recorded_by_id=manager.id,
                created_at=now,
            ),
        ]
    )

    db.add_all(
        [
            Expense(
                category="THREAD_TRIMS",
                description="Anchor threads, buttons, fusible interlining & zippers",
                amount=1450,
                method="CASH",
                recorded_by_id=manager.id,
            ),
            Expense(
                category="ELECTRICITY",
                description="Shop & steam press power bill",
                amount=3200,
                method="UPI",
                recorded_by_id=owner.id,
            ),
            Appointment(
                customer_name="Rohan Malhotra",
                phone="9811122334",
                preferred_date=day(2).strftime("%Y-%m-%d"),
                preferred_slot="11:30 AM - 12:30 PM",
                service_type="SUIT",
                notes="Bringing Italian wool suiting for wedding tux",
                status="PENDING",
            ),
            Appointment(
                customer_name="Harshvardhan Joshi",
                phone="9811199887",
                preferred_date=day(1).strftime("%Y-%m-%d"),
                preferred_slot="04:00 PM - 05:00 PM",
                service_type="BLAZER",
                notes="Need fitting for 2 festive linen blazers",
                status="CONFIRMED",
                handled_by_id=manager.id,
            ),
            Enquiry(
                name="Siddharth Verma",
                phone="9828055443",
                subject="Bulk family kurta stitching for wedding",
                message="We have 18 metres of raw silk fabric for 6 matching kurtas. Can you deliver in 10 days?",
                status="NEW",
            ),
            AuditLog(
                actor_id=owner.id,
                actor_role="OWNER",
                action="SYSTEM_INITIALIZED",
                entity_type="ShopSettings",
                entity_id="default",
                summary="Initialized StitchVilla for Fashion Villa (Order prefix 26FV)",
            ),
            NotificationLog(
                channel="EMAIL",
                recipient="arvind.mehta@example.in",
                event_type="GARMENT_READY",
                message="[Fashion Villa Order Ready] Namaste Dr. Arvind Mehta, your Order 26FV0003 is READY for pickup at Fashion Villa!",
                status="LOGGED_DEV",
            ),
        ]
    )
    db.commit()


if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
        print("StitchVilla database seeded successfully.")
    finally:
        db.close()
