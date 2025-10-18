# app/crud/question_set.py
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
from app.models.question_set import QuestionSet
from app.models.question import Question
from app.schemas.question_set import QuestionSetCreate, QuestionSetUpdate


def get_question_set(db: Session, set_id: str) -> Optional[QuestionSet]:
    """Get a single question set by ID"""
    return db.query(QuestionSet).filter(QuestionSet.id == set_id).first()


def get_question_sets(
    db: Session,
    query: Optional[str] = None,
    skip: int = 0,
    limit: int = 100
) -> List[QuestionSet]:
    """Get all question sets with optional search and pagination"""
    q = db.query(QuestionSet)

    if query:
        search = f"%{query}%"
        q = q.filter(QuestionSet.title.ilike(search))

    return q.order_by(QuestionSet.updated_at.desc()).offset(skip).limit(limit).all()


def create_question_set(db: Session, question_set: QuestionSetCreate) -> QuestionSet:
    """Create a new question set"""
    db_question_set = QuestionSet(
        title=question_set.title,
        description=question_set.description
    )
    db.add(db_question_set)
    db.commit()
    db.refresh(db_question_set)
    return db_question_set


def update_question_set(
    db: Session,
    set_id: str,
    question_set: QuestionSetUpdate
) -> Optional[QuestionSet]:
    """Update a question set"""
    db_question_set = get_question_set(db, set_id)
    if db_question_set:
        update_data = question_set.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(db_question_set, field, value)
        db.commit()
        db.refresh(db_question_set)
    return db_question_set


def delete_question_set(db: Session, set_id: str) -> bool:
    """Delete a question set (cascade deletes all questions)"""
    db_question_set = get_question_set(db, set_id)
    if db_question_set:
        db.delete(db_question_set)
        db.commit()
        return True
    return False


def duplicate_question_set(db: Session, set_id: str) -> Optional[QuestionSet]:
    """Duplicate a question set with all its questions"""
    original = get_question_set(db, set_id)
    if original:
        # Create duplicate question set
        duplicate = QuestionSet(
            title=f"{original.title} (копия)",
            description=original.description
        )
        db.add(duplicate)
        db.flush()  # Get the ID without committing

        # Duplicate all questions
        for question in original.question_items:
            duplicate_question = Question(
                set_id=duplicate.id,
                title=question.title,
                prompt=question.prompt,
                required=question.required,
                order=question.order,
                status=question.status
            )
            db.add(duplicate_question)

        db.commit()
        db.refresh(duplicate)
        return duplicate
    return None


def get_questions_count(db: Session, set_id: str) -> int:
    """Get the count of questions in a question set"""
    return db.query(func.count(Question.id)).filter(Question.set_id == set_id).scalar()
