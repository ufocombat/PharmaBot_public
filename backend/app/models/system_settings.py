# app/models/system_settings.py
from sqlalchemy import Column, String, Text, DateTime, Boolean
from sqlalchemy.sql import func
from app.db.base import Base


class SystemSettings(Base):
    """
    System settings model for storing application-wide configuration

    Uses singleton pattern - only one row with key='default' should exist
    """
    __tablename__ = "system_settings"

    key = Column(String(50), primary_key=True, default="default")

    # System prompt template that will be used to enrich user questions
    system_prompt = Column(
        Text,
        nullable=False,
        default="""Ты эксперт по анализу медицинских инструкций и фармацевтических документов.

КОНТЕКСТ ИЗ ДОКУМЕНТА:
{context}

ВОПРОС ПОЛЬЗОВАТЕЛЯ:
{question}

ИНСТРУКЦИЯ:
На основе предоставленных фрагментов документа ответь на вопрос пользователя. Если информация есть в контексте - дай точный ответ. Если информации недостаточно, сообщи об этом.

ОТВЕТ:"""
    )

    # Google Drive settings
    google_drive_folder_id = Column(String(255), nullable=True)
    google_drive_enabled = Column(Boolean, default=False, nullable=False)

    # Timestamps
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())
