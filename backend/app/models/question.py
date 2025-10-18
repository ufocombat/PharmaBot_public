# app/models/question.py
from sqlalchemy import Column, String, Integer, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.base import Base
import uuid


class Question(Base):
    __tablename__ = "questions"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    set_id = Column(String, ForeignKey("question_sets.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(120), nullable=False)
    prompt = Column(Text, nullable=False)
    required = Column(Boolean, default=True)
    order = Column(Integer, nullable=False)
    status = Column(String(20), default="active")  # active|disabled
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    # Relationship
    question_set = relationship("QuestionSet", back_populates="question_items")