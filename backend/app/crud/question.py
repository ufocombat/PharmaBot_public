# app/crud/question.py
from sqlalchemy.orm import Session
from typing import List, Optional
from app.models.question import Question
from app.schemas.question import QuestionCreate, QuestionUpdate


def get_question(db: Session, question_id: str) -> Optional[Question]:
    """Get a single question by ID"""
    return db.query(Question).filter(Question.id == question_id).first()


def get_questions_by_set(db: Session, set_id: str) -> List[Question]:
    """Get all questions for a question set, ordered by order field"""
    return db.query(Question).filter(Question.set_id == set_id).order_by(Question.order).all()


def create_question(db: Session, set_id: str, question: QuestionCreate) -> Question:
    """Create a new question in a question set"""
    # Get the maximum order for this set
    max_order = db.query(Question).filter(Question.set_id == set_id).count()

    db_question = Question(
        set_id=set_id,
        title=question.title,
        prompt=question.prompt,
        required=question.required,
        order=max_order + 1
    )
    db.add(db_question)
    db.commit()
    db.refresh(db_question)
    return db_question


def update_question(db: Session, question_id: str, question: QuestionUpdate) -> Optional[Question]:
    """Update a question"""
    db_question = get_question(db, question_id)
    if db_question:
        update_data = question.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(db_question, field, value)
        db.commit()
        db.refresh(db_question)
    return db_question


def delete_question(db: Session, question_id: str) -> bool:
    """Delete a question and reorder remaining questions"""
    db_question = get_question(db, question_id)
    if db_question:
        set_id = db_question.set_id
        deleted_order = db_question.order

        # Delete the question
        db.delete(db_question)

        # Reorder remaining questions
        questions_to_reorder = db.query(Question).filter(
            Question.set_id == set_id,
            Question.order > deleted_order
        ).all()

        for q in questions_to_reorder:
            q.order -= 1

        db.commit()
        return True
    return False


def reorder_questions(db: Session, set_id: str, question_ids: List[str]) -> bool:
    """Reorder questions based on provided ID list"""
    # Verify all questions belong to this set
    questions = db.query(Question).filter(
        Question.set_id == set_id,
        Question.id.in_(question_ids)
    ).all()

    if len(questions) != len(question_ids):
        return False

    # Create a mapping of question_id to question object
    question_map = {q.id: q for q in questions}

    # Update order based on position in the list
    for idx, question_id in enumerate(question_ids, start=1):
        if question_id in question_map:
            question_map[question_id].order = idx

    db.commit()
    return True


def duplicate_question(db: Session, question_id: str) -> Optional[Question]:
    """Duplicate a question"""
    original = get_question(db, question_id)
    if original:
        max_order = db.query(Question).filter(Question.set_id == original.set_id).count()

        duplicate = Question(
            set_id=original.set_id,
            title=f"{original.title} (копия)",
            prompt=original.prompt,
            required=original.required,
            order=max_order + 1,
            status=original.status
        )
        db.add(duplicate)
        db.commit()
        db.refresh(duplicate)
        return duplicate
    return None
