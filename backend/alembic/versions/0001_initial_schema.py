"""Initial StitchVilla schema

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-02
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    from app.core.database import Base
    from app.models import models  # noqa: F401

    Base.metadata.create_all(bind=bind)


def downgrade() -> None:
    bind = op.get_bind()
    from app.core.database import Base
    from app.models import models  # noqa: F401

    Base.metadata.drop_all(bind=bind)
