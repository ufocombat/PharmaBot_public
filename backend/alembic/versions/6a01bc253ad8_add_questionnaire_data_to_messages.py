"""Add questionnaire_data to messages

Revision ID: 6a01bc253ad8
Revises: 51b90e407c2c
Create Date: 2025-10-13 12:31:28.805090

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '6a01bc253ad8'
down_revision = '51b90e407c2c'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add questionnaire_data column as JSONB
    op.add_column('messages', sa.Column('questionnaire_data', sa.JSON(), nullable=True))


def downgrade() -> None:
    # Remove questionnaire_data column
    op.drop_column('messages', 'questionnaire_data')
