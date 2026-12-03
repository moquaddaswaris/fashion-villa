"""Add customer email column

Revision ID: 0003_customer_email
Revises: 0002_catalogue
Create Date: 2026-12-03
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0003_customer_email"
down_revision: Union[str, None] = "0002_catalogue"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    cols = [c["name"] for c in inspector.get_columns("customers")]
    if "email" not in cols:
        op.add_column("customers", sa.Column("email", sa.String(length=160), nullable=True))


def downgrade() -> None:
    op.drop_column("customers", "email")
