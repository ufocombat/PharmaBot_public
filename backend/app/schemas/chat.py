# app/schemas/chat.py
from pydantic import BaseModel
from datetime import datetime
from typing import Optional, List


class ChatBase(BaseModel):
    title: Optional[str] = None
    document_id: Optional[str] = None


class ChatCreate(ChatBase):
    pass


class ChatUpdate(BaseModel):
    title: Optional[str] = None
    document_id: Optional[str] = None


class ChatResponse(ChatBase):
    id: str
    document_id: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ChatWithMessages(ChatResponse):
    messages: List["MessageResponse"] = []

    class Config:
        from_attributes = True


# Import after to avoid circular dependency
from app.schemas.message import MessageResponse
ChatWithMessages.model_rebuild()
