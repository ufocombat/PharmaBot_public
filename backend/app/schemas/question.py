# app/schemas/question.py
from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional


class QuestionBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=120)
    prompt: str = Field(..., min_length=1, max_length=2000)
    required: bool = True


class QuestionCreate(QuestionBase):
    pass


class QuestionUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=120)
    prompt: Optional[str] = Field(None, min_length=1, max_length=2000)
    required: Optional[bool] = None


class QuestionResponse(QuestionBase):
    id: str
    set_id: str = Field(alias="setId", serialization_alias="setId")
    order: int
    status: str
    created_at: datetime = Field(alias="createdAt", serialization_alias="createdAt")
    updated_at: datetime = Field(alias="updatedAt", serialization_alias="updatedAt")

    class Config:
        from_attributes = True
        populate_by_name = True


class QuestionReorderRequest(BaseModel):
    order: list[str] = Field(..., description="Array of question IDs in new order")
