"""Streamline garment stages to 5 steps

Revision ID: 0004_streamline_stages
Revises: 0003_customer_email
Create Date: 2026-12-03
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0004_streamline_stages"
down_revision: Union[str, None] = "0003_customer_email"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


STAGE_MAP = {
    "MEASUREMENTS_CONFIRMED": "ORDER_RECEIVED",
    "FABRIC_RECEIVED": "ORDER_RECEIVED",
    "FINISHING": "STITCHING",
    "TRIAL_FITTING": "STITCHING",
    "QUALITY_CHECK": "READY",
}


def upgrade() -> None:
    bind = op.get_bind()
    for old_stage, new_stage in STAGE_MAP.items():
        bind.execute(
            sa.text("UPDATE order_garments SET stage = :new_s WHERE stage = :old_s"),
            {"new_s": new_stage, "old_s": old_stage},
        )
        bind.execute(
            sa.text("UPDATE stage_logs SET from_stage = :new_s WHERE from_stage = :old_s"),
            {"new_s": new_stage, "old_s": old_stage},
        )
        bind.execute(
            sa.text("UPDATE stage_logs SET to_stage = :new_s WHERE to_stage = :old_s"),
            {"new_s": new_stage, "old_s": old_stage},
        )


def downgrade() -> None:
    # Cannot losslessly expand consolidated stages back to legacy names.
    pass
