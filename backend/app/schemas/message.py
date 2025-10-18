# app/schemas/message.py
from pydantic import BaseModel
from datetime import datetime
from typing import Optional, Dict, Any
from app.models.message import MessageRole


class MessageBase(BaseModel):
    role: MessageRole
    content: str


class MessageCreate(MessageBase):
    chat_id: str
    file_name: Optional[str] = None
    file_path: Optional[str] = None
    file_type: Optional[str] = None
    file_size: Optional[str] = None
    questionnaire_data: Optional[Dict[str, Any]] = None


class MessageUpdate(BaseModel):
    content: Optional[str] = None
    questionnaire_data: Optional[Dict[str, Any]] = None


class MessageResponse(MessageBase):
    id: str
    chat_id: str
    file_name: Optional[str] = None
    file_path: Optional[str] = None
    file_type: Optional[str] = None
    file_size: Optional[str] = None
    questionnaire_data: Optional[Dict[str, Any]] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class FileUploadResponse(BaseModel):
    """Detailed response returned after uploading a document to chat."""

    user_message: MessageResponse
    status_message: MessageResponse
    document_id: str
    reused_existing: bool = False

    class Config:
        from_attributes = True
