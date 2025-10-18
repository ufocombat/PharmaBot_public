"""
Google Sheets Export model
"""
from sqlalchemy import Column, String, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid

from app.db.base import Base


def generate_uuid():
    return str(uuid.uuid4())


class GoogleSheetExport(Base):
    """
    Model for tracking exported Google Sheets documents
    """
    __tablename__ = "google_sheet_exports"

    id = Column(String(36), primary_key=True, default=generate_uuid)

    # Document information
    title = Column(String(500), nullable=False, index=True)  # Name to display in list
    questionnaire_name = Column(String(500), nullable=True)  # Original questionnaire name
    drug_name = Column(String(500), nullable=True, index=True)  # Drug name if available

    # Google Sheets info
    spreadsheet_id = Column(String(100), nullable=False, unique=True, index=True)
    spreadsheet_url = Column(String(500), nullable=False)

    # Relations
    chat_id = Column(String(36), ForeignKey('chats.id', ondelete='CASCADE'), nullable=True, index=True)
    chat = relationship("Chat", back_populates="google_sheet_exports")

    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    def __repr__(self):
        return f"<GoogleSheetExport(id={self.id}, title={self.title}, spreadsheet_id={self.spreadsheet_id})>"
