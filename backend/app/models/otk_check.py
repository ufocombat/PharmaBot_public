"""
OTK (Quality Control) Check models
"""
from sqlalchemy import Column, String, Integer, DateTime, Float, Boolean, ForeignKey, Text, Enum as SQLEnum
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid
import enum

from app.db.base import Base


def generate_uuid():
    return str(uuid.uuid4())


class OtkStatus(str, enum.Enum):
    """Status of OTK check"""
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    ERROR = "error"
    CANCELLED = "cancelled"


class OtkVerdict(str, enum.Enum):
    """Verdict of answer verification"""
    OK = "OK"
    ERROR = "ERROR"
    NOT_CHECKED = "NOT_CHECKED"


class OtkCheck(Base):
    """
    Model for tracking OTK check sessions
    """
    __tablename__ = "otk_checks"

    id = Column(String(36), primary_key=True, default=generate_uuid)

    # Document relation (nullable for chat questionnaires)
    document_id = Column(String(36), ForeignKey('documents.id', ondelete='CASCADE'), nullable=True, index=True)

    # Status
    status = Column(SQLEnum(OtkStatus), default=OtkStatus.PENDING, nullable=False, index=True)

    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    started_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    completed_at = Column(DateTime, nullable=True)

    # Progress tracking
    total_questions = Column(Integer, default=0, nullable=False)
    processed_questions = Column(Integer, default=0, nullable=False)
    current_question = Column(Text, nullable=True)  # Current question being checked

    # Results summary
    ok_count = Column(Integer, default=0, nullable=False)
    error_count = Column(Integer, default=0, nullable=False)
    not_checked_count = Column(Integer, default=0, nullable=False)

    # Performance metrics
    avg_time_per_question = Column(Float, nullable=True)  # seconds
    total_processing_time = Column(Float, nullable=True)  # seconds

    # Google Sheets integration
    google_sheet_updated = Column(Boolean, default=False, nullable=False)
    google_sheet_column = Column(String(5), default="E", nullable=True)  # Column for OTK results
    google_sheet_url = Column(String(500), nullable=True)

    # Error tracking
    error_message = Column(Text, nullable=True)

    # Relationships
    results = relationship("OtkResult", back_populates="check", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<OtkCheck(id={self.id}, document_id={self.document_id}, status={self.status}, {self.processed_questions}/{self.total_questions})>"


class OtkResult(Base):
    """
    Model for storing individual question check results
    """
    __tablename__ = "otk_results"

    id = Column(String(36), primary_key=True, default=generate_uuid)

    # Check relation
    check_id = Column(String(36), ForeignKey('otk_checks.id', ondelete='CASCADE'), nullable=False, index=True)

    # Question identification
    question_id = Column(String(100), nullable=True)  # Question ID if available
    question_index = Column(Integer, nullable=False)  # Row index in spreadsheet
    question_text = Column(Text, nullable=False)

    # Answer data
    original_answer = Column(Text, nullable=False)  # Original answer from ChatGPT/system

    # Verification result
    verdict = Column(SQLEnum(OtkVerdict), nullable=False, index=True)
    raw_verdict = Column(Text, nullable=True)  # Full response from Claude
    corrected_answer = Column(Text, nullable=True)  # Corrected answer if ERROR

    # Claude API metadata
    claude_model = Column(String(100), default="claude-sonnet-4-20250514", nullable=True)

    # Performance
    processing_time = Column(Float, nullable=True)  # seconds
    checked_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    # Error tracking
    error_message = Column(Text, nullable=True)

    # Relationships
    check = relationship("OtkCheck", back_populates="results")

    def __repr__(self):
        return f"<OtkResult(id={self.id}, verdict={self.verdict}, question_index={self.question_index})>"
