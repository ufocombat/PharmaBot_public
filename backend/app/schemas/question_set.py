# app/schemas/question_set.py
from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional
from app.schemas.question import QuestionResponse


class QuestionSetBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=120)
    description: Optional[str] = None


class QuestionSetCreate(QuestionSetBase):
    pass


class QuestionSetUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=120)
    description: Optional[str] = None


class QuestionSetResponse(QuestionSetBase):
    id: str
    created_at: datetime = Field(alias="createdAt", serialization_alias="createdAt")
    updated_at: datetime = Field(alias="updatedAt", serialization_alias="updatedAt")
    questions_count: int = Field(default=0, alias="questionsCount", serialization_alias="questionsCount")

    class Config:
        from_attributes = True
        populate_by_name = True


class QuestionSetWithQuestionsResponse(QuestionSetResponse):
    question_items: list[QuestionResponse] = Field(default=[], alias="questionItems", serialization_alias="questionItems")

    class Config:
        from_attributes = True
        populate_by_name = True
