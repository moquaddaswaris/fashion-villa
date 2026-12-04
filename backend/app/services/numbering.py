from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.models.models import Customer, OrderSequence, PaymentLedger


def generate_next_order_number(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    seq = db.query(OrderSequence).filter(OrderSequence.year == year).first()
    if not seq:
        seq = OrderSequence(year=year, last_seq=1)
        db.add(seq)
        db.flush()
        next_num = 1
    else:
        seq.last_seq += 1
        db.flush()
        next_num = seq.last_seq
    return f"{year % 100:02d}FV{next_num:04d}"


def generate_next_customer_code(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    count = db.query(Customer).count()
    return f"CUS-{year}-{count + 1:04d}"


def generate_next_receipt_number(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    count = db.query(PaymentLedger).count()
    return f"RCP-{year}-{count + 1:04d}"
