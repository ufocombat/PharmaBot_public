# app/schemas/document.py
from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class DocumentBase(BaseModel):
    name: str
    size: int


class DocumentCreate(DocumentBase):
    file_path: str


class DocumentUpdate(BaseModel):
    name: Optional[str] = None
    is_active: Optional[bool] = None


class DocumentResponse(DocumentBase):
    id: str
    file_path: str
    uploaded_at: datetime
    is_active: bool

    # RAG/FAISS indexing fields
    index_status: Optional[str] = "pending"
    index_path: Optional[str] = None
    index_created_at: Optional[datetime] = None
    index_error: Optional[str] = None
    chunk_count: Optional[int] = None
    embedding_model: Optional[str] = "text-embedding-ada-002"

    # Q&A processing fields
    has_processed_answers: Optional[bool] = False
    google_sheet_id: Optional[str] = None
    google_sheet_url: Optional[str] = None

    class Config:
        from_attributes = True
