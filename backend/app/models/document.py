# app/models/document.py
from sqlalchemy import Column, String, Integer, DateTime, Boolean, Text, Index
from sqlalchemy.sql import func
from app.db.base import Base
import uuid


class Document(Base):
    __tablename__ = "documents"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String, nullable=False)
    file_path = Column(String, nullable=False)
    file_hash = Column(String(64), nullable=True, index=True)  # SHA-256 hash for deduplication
    size = Column(Integer, nullable=False)
    uploaded_at = Column(DateTime, server_default=func.now())
    is_active = Column(Boolean, default=True)

    # RAG/FAISS indexing fields
    index_status = Column(String, default="pending")  # pending, indexing, indexed, failed
    index_path = Column(String, nullable=True)  # Path to FAISS index directory
    index_created_at = Column(DateTime, nullable=True)
    index_error = Column(Text, nullable=True)  # Error message if indexing failed
    chunk_count = Column(Integer, nullable=True)  # Number of text chunks
    embedding_model = Column(String, default="text-embedding-ada-002")

    # Q&A processing fields
    has_processed_answers = Column(Boolean, default=False, nullable=False)  # Has Q&A been processed
    google_sheet_id = Column(String, nullable=True)  # Google Sheets ID for exported Q&A
    google_sheet_url = Column(String, nullable=True)  # Google Sheets URL
