"""Add catalogue_items table

Revision ID: 0002_catalogue
Revises: 0001_initial
Create Date: 2026-12-02
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0002_catalogue"
down_revision: Union[str, None] = "0001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "catalogue_items" not in inspector.get_table_names():
        op.create_table(
            "catalogue_items",
            sa.Column("id", sa.String(length=32), primary_key=True),
            sa.Column("title", sa.String(length=160), nullable=False),
            sa.Column("category", sa.String(length=40), nullable=False),
            sa.Column("description", sa.Text(), nullable=False),
            sa.Column("fabric_suggestion", sa.String(length=160), nullable=True),
            sa.Column("starting_price", sa.Float(), nullable=False, server_default="1200"),
            sa.Column("turnaround_days", sa.Integer(), nullable=False, server_default="6"),
            sa.Column("image_url", sa.String(length=500), nullable=True),
            sa.Column("is_featured", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("is_archived", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("created_by_id", sa.String(length=32), sa.ForeignKey("users.id"), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
        )
        op.create_index("ix_catalogue_items_category", "catalogue_items", ["category"])


def downgrade() -> None:
    op.drop_table("catalogue_items")
