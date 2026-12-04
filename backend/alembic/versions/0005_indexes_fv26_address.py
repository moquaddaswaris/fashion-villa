"""Add composite performance indexes, update shop address, and format FV26 order IDs

Revision ID: 0005_indexes_fv26_address
Revises: 0004_streamline_stages
Create Date: 2026-12-04
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0005_indexes_fv26_address"
down_revision: Union[str, None] = "0004_streamline_stages"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

NEW_ADDRESS = "Near Tower Chauk, Sarai Road, Gaya, Bihar - 823001"


def upgrade() -> None:
    bind = op.get_bind()

    # Create composite indexes cleanly (idempotent)
    index_stmts = [
        "CREATE INDEX IF NOT EXISTS ix_orders_active_status_created ON orders (is_archived, status, created_at)",
        "CREATE INDEX IF NOT EXISTS ix_garments_order_active_stage ON order_garments (order_id, is_archived, stage)",
        "CREATE INDEX IF NOT EXISTS ix_garments_tailor_active_due ON order_garments (assigned_tailor_id, is_archived, due_date)",
        "CREATE INDEX IF NOT EXISTS ix_customers_archived_created ON customers (is_archived, created_at)",
        "CREATE INDEX IF NOT EXISTS ix_expenses_archived_date ON expenses (is_archived, expense_date)",
        "CREATE INDEX IF NOT EXISTS ix_appointments_status_created ON appointments (status, created_at)",
        "CREATE INDEX IF NOT EXISTS ix_enquiries_status_created ON enquiries (status, created_at)",
    ]
    for stmt in index_stmts:
        bind.execute(sa.text(stmt))

    # Update shop address to Gaya, Bihar
    bind.execute(
        sa.text("UPDATE shop_settings SET address = :addr WHERE id = 'default'"),
        {"addr": NEW_ADDRESS},
    )

    # Migrate existing FV-20xx-xxxx order IDs & garment codes cleanly to FV26-xxxx
    orders = bind.execute(sa.text("SELECT id, order_number FROM orders WHERE order_number LIKE 'FV-20%'")).fetchall()
    for row in orders:
        old_num = row[1]
        parts = old_num.split("-")
        if len(parts) == 3 and len(parts[1]) == 4:
            new_num = f"FV{parts[1][2:]}-{parts[2]}"
            bind.execute(
                sa.text("UPDATE orders SET order_number = :new_num WHERE id = :oid"),
                {"new_num": new_num, "oid": row[0]},
            )

    garments = bind.execute(sa.text("SELECT id, garment_code FROM order_garments WHERE garment_code LIKE 'FV-20%'")).fetchall()
    for row in garments:
        old_code = row[1]
        parts = old_code.split("-")
        if len(parts) >= 4 and len(parts[1]) == 4:
            new_code = f"FV{parts[1][2:]}-" + "-".join(parts[2:])
            bind.execute(
                sa.text("UPDATE order_garments SET garment_code = :new_code WHERE id = :gid"),
                {"new_code": new_code, "gid": row[0]},
            )


def downgrade() -> None:
    pass
