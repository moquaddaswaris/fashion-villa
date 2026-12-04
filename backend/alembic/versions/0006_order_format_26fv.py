"""Change order number format to 26FVxxxx (YYFVxxxx)

Revision ID: 0006_order_format_26fv
Revises: 0005_indexes_fv26_address
Create Date: 2026-12-04
"""
import re
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0006_order_format_26fv"
down_revision: Union[str, None] = "0005_indexes_fv26_address"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _convert_code(val: str) -> str:
    # Converts FV26-0001 -> 26FV0001, FV26-0001-G1 -> 26FV0001-G1, FV-2026-0001 -> 26FV0001
    m = re.match(r"^FV(\d{2})-(\d+)(.*)$", val)
    if m:
        return f"{m.group(1)}FV{m.group(2)}{m.group(3)}"
    m2 = re.match(r"^FV-20(\d{2})-(\d+)(.*)$", val)
    if m2:
        return f"{m2.group(1)}FV{m2.group(2)}{m2.group(3)}"
    return val


def upgrade() -> None:
    bind = op.get_bind()
    orders = bind.execute(sa.text("SELECT id, order_number FROM orders WHERE order_number LIKE 'FV%'")).fetchall()
    for row in orders:
        new_num = _convert_code(row[1])
        if new_num != row[1]:
            bind.execute(
                sa.text("UPDATE orders SET order_number = :new_num WHERE id = :oid"),
                {"new_num": new_num, "oid": row[0]},
            )

    garments = bind.execute(sa.text("SELECT id, garment_code FROM order_garments WHERE garment_code LIKE 'FV%'")).fetchall()
    for row in garments:
        new_code = _convert_code(row[1])
        if new_code != row[1]:
            bind.execute(
                sa.text("UPDATE order_garments SET garment_code = :new_code WHERE id = :gid"),
                {"new_code": new_code, "gid": row[0]},
            )


def downgrade() -> None:
    pass
