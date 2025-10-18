# app/api/v1/questions.py
from fastapi import APIRouter, Depends, HTTPException, status, Query
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from typing import List, Optional
from app.api.deps import get_db
from app.schemas.question_set import (
    QuestionSetResponse,
    QuestionSetCreate,
    QuestionSetUpdate,
    QuestionSetWithQuestionsResponse
)
from app.schemas.question import (
    QuestionResponse,
    QuestionCreate,
    QuestionUpdate,
    QuestionReorderRequest
)
from app.crud import question_set as crud_question_set
from app.crud import question as crud_question

router = APIRouter(default_response_class=JSONResponse)


# Question Set endpoints
@router.get("/question-sets", response_model=List[QuestionSetResponse], response_model_by_alias=True)
def list_question_sets(
    query: Optional[str] = Query(None, description="Search query for question set title"),
    skip: int = Query(0, alias="offset"),
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """
    Get list of all question sets with optional search
    """
    question_sets = crud_question_set.get_question_sets(db, query=query, skip=skip, limit=limit)

    # Add questions_count to each question set
    result = []
    for qs in question_sets:
        qs_dict = {
            "id": qs.id,
            "title": qs.title,
            "description": qs.description,
            "created_at": qs.created_at,
            "updated_at": qs.updated_at,
            "questions_count": crud_question_set.get_questions_count(db, qs.id)
        }
        result.append(qs_dict)

    return result


@router.get("/question-sets/{set_id}", response_model=QuestionSetWithQuestionsResponse, response_model_by_alias=True)
def get_question_set(
    set_id: str,
    include: Optional[str] = Query(None, description="Include related data (e.g., 'questions')"),
    db: Session = Depends(get_db)
):
    """
    Get a specific question set by ID, optionally with questions
    """
    question_set = crud_question_set.get_question_set(db, set_id)
    if not question_set:
        raise HTTPException(status_code=404, detail="Question set not found")

    result = {
        "id": question_set.id,
        "title": question_set.title,
        "description": question_set.description,
        "created_at": question_set.created_at,
        "updated_at": question_set.updated_at,
        "questions_count": crud_question_set.get_questions_count(db, set_id),
        "question_items": question_set.question_items if include == "questions" else []
    }

    return result


@router.post("/question-sets", response_model=QuestionSetResponse, response_model_by_alias=True, status_code=status.HTTP_201_CREATED)
def create_question_set(question_set: QuestionSetCreate, db: Session = Depends(get_db)):
    """
    Create a new question set
    """
    db_question_set = crud_question_set.create_question_set(db, question_set)

    return {
        "id": db_question_set.id,
        "title": db_question_set.title,
        "description": db_question_set.description,
        "created_at": db_question_set.created_at,
        "updated_at": db_question_set.updated_at,
        "questions_count": 0
    }


@router.patch("/question-sets/{set_id}", response_model=QuestionSetResponse, response_model_by_alias=True)
def update_question_set(
    set_id: str,
    question_set_update: QuestionSetUpdate,
    db: Session = Depends(get_db)
):
    """
    Update question set
    """
    db_question_set = crud_question_set.update_question_set(db, set_id, question_set_update)
    if not db_question_set:
        raise HTTPException(status_code=404, detail="Question set not found")

    return {
        "id": db_question_set.id,
        "title": db_question_set.title,
        "description": db_question_set.description,
        "created_at": db_question_set.created_at,
        "updated_at": db_question_set.updated_at,
        "questions_count": crud_question_set.get_questions_count(db, set_id)
    }


@router.delete("/question-sets/{set_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_question_set(set_id: str, db: Session = Depends(get_db)):
    """
    Delete a question set (cascade deletes all questions)
    """
    success = crud_question_set.delete_question_set(db, set_id)
    if not success:
        raise HTTPException(status_code=404, detail="Question set not found")
    return None


@router.post("/question-sets/{set_id}/duplicate", response_model=QuestionSetResponse, response_model_by_alias=True, status_code=status.HTTP_201_CREATED)
def duplicate_question_set(set_id: str, db: Session = Depends(get_db)):
    """
    Duplicate a question set with all its questions
    """
    duplicate = crud_question_set.duplicate_question_set(db, set_id)
    if not duplicate:
        raise HTTPException(status_code=404, detail="Question set not found")

    return {
        "id": duplicate.id,
        "title": duplicate.title,
        "description": duplicate.description,
        "created_at": duplicate.created_at,
        "updated_at": duplicate.updated_at,
        "questions_count": crud_question_set.get_questions_count(db, duplicate.id)
    }


# Question endpoints
@router.post("/question-sets/{set_id}/questions", response_model=QuestionResponse, response_model_by_alias=True, status_code=status.HTTP_201_CREATED)
def create_question(
    set_id: str,
    question: QuestionCreate,
    db: Session = Depends(get_db)
):
    """
    Create a new question in a question set
    """
    # Verify question set exists
    question_set = crud_question_set.get_question_set(db, set_id)
    if not question_set:
        raise HTTPException(status_code=404, detail="Question set not found")

    db_question = crud_question.create_question(db, set_id, question)
    return db_question


@router.patch("/questions/{question_id}", response_model=QuestionResponse, response_model_by_alias=True)
def update_question(
    question_id: str,
    question_update: QuestionUpdate,
    db: Session = Depends(get_db)
):
    """
    Update a question
    """
    db_question = crud_question.update_question(db, question_id, question_update)
    if not db_question:
        raise HTTPException(status_code=404, detail="Question not found")
    return db_question


@router.delete("/questions/{question_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_question(question_id: str, db: Session = Depends(get_db)):
    """
    Delete a question
    """
    success = crud_question.delete_question(db, question_id)
    if not success:
        raise HTTPException(status_code=404, detail="Question not found")
    return None


@router.post("/questions/{question_id}/duplicate", response_model=QuestionResponse, response_model_by_alias=True, status_code=status.HTTP_201_CREATED)
def duplicate_question(question_id: str, db: Session = Depends(get_db)):
    """
    Duplicate a question
    """
    duplicate = crud_question.duplicate_question(db, question_id)
    if not duplicate:
        raise HTTPException(status_code=404, detail="Question not found")
    return duplicate


@router.patch("/question-sets/{set_id}/questions/reorder")
def reorder_questions(
    set_id: str,
    reorder_request: QuestionReorderRequest,
    db: Session = Depends(get_db)
):
    """
    Reorder questions in a question set
    """
    # Verify question set exists
    question_set = crud_question_set.get_question_set(db, set_id)
    if not question_set:
        raise HTTPException(status_code=404, detail="Question set not found")

    success = crud_question.reorder_questions(db, set_id, reorder_request.order)
    if not success:
        raise HTTPException(status_code=400, detail="Invalid question IDs or order")

    return {"status": "success", "message": "Questions reordered successfully"}
