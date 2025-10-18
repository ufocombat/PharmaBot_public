"""Add OTK tables and update document model

Revision ID: a1b2c3d4e5f6
Revises: 33df16f73b07
Create Date: 2025-10-15 07:30:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision = 'a1b2c3d4e5f6'
down_revision = '33df16f73b07'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add fields to documents table
    op.add_column('documents', sa.Column('has_processed_answers', sa.Boolean(), nullable=False, server_default='false'))
    op.add_column('documents', sa.Column('google_sheet_id', sa.String(), nullable=True))
    op.add_column('documents', sa.Column('google_sheet_url', sa.String(), nullable=True))

    # Create otk_checks table
    op.create_table('otk_checks',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('document_id', sa.String(length=36), nullable=False),
        sa.Column('status', sa.Enum('PENDING', 'RUNNING', 'COMPLETED', 'ERROR', 'CANCELLED', name='otkstatus'), nullable=False),
        sa.Column('started_at', sa.DateTime(), nullable=False),
        sa.Column('completed_at', sa.DateTime(), nullable=True),
        sa.Column('total_questions', sa.Integer(), nullable=False),
        sa.Column('processed_questions', sa.Integer(), nullable=False),
        sa.Column('current_question', sa.Text(), nullable=True),
        sa.Column('ok_count', sa.Integer(), nullable=False),
        sa.Column('error_count', sa.Integer(), nullable=False),
        sa.Column('not_checked_count', sa.Integer(), nullable=False),
        sa.Column('avg_time_per_question', sa.Float(), nullable=True),
        sa.Column('total_processing_time', sa.Float(), nullable=True),
        sa.Column('google_sheet_updated', sa.Boolean(), nullable=False),
        sa.Column('google_sheet_column', sa.String(length=5), nullable=True),
        sa.Column('google_sheet_url', sa.String(length=500), nullable=True),
        sa.Column('error_message', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['document_id'], ['documents.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_otk_checks_document_id'), 'otk_checks', ['document_id'], unique=False)
    op.create_index(op.f('ix_otk_checks_status'), 'otk_checks', ['status'], unique=False)

    # Create otk_results table
    op.create_table('otk_results',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('check_id', sa.String(length=36), nullable=False),
        sa.Column('question_id', sa.String(length=100), nullable=True),
        sa.Column('question_index', sa.Integer(), nullable=False),
        sa.Column('question_text', sa.Text(), nullable=False),
        sa.Column('original_answer', sa.Text(), nullable=False),
        sa.Column('verdict', sa.Enum('OK', 'ERROR', 'NOT_CHECKED', name='otkverdict'), nullable=False),
        sa.Column('raw_verdict', sa.Text(), nullable=True),
        sa.Column('corrected_answer', sa.Text(), nullable=True),
        sa.Column('claude_model', sa.String(length=100), nullable=True),
        sa.Column('processing_time', sa.Float(), nullable=True),
        sa.Column('checked_at', sa.DateTime(), nullable=False),
        sa.Column('error_message', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['check_id'], ['otk_checks.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_otk_results_check_id'), 'otk_results', ['check_id'], unique=False)
    op.create_index(op.f('ix_otk_results_verdict'), 'otk_results', ['verdict'], unique=False)


def downgrade() -> None:
    # Drop otk_results table
    op.drop_index(op.f('ix_otk_results_verdict'), table_name='otk_results')
    op.drop_index(op.f('ix_otk_results_check_id'), table_name='otk_results')
    op.drop_table('otk_results')

    # Drop otk_checks table
    op.drop_index(op.f('ix_otk_checks_status'), table_name='otk_checks')
    op.drop_index(op.f('ix_otk_checks_document_id'), table_name='otk_checks')
    op.drop_table('otk_checks')

    # Drop enums
    sa.Enum(name='otkverdict').drop(op.get_bind(), checkfirst=True)
    sa.Enum(name='otkstatus').drop(op.get_bind(), checkfirst=True)

    # Remove fields from documents table
    op.drop_column('documents', 'google_sheet_url')
    op.drop_column('documents', 'google_sheet_id')
    op.drop_column('documents', 'has_processed_answers')
