# app/crud/message.py
from sqlalchemy.orm import Session
from typing import List, Optional
from app.models.message import Message
from app.schemas.message import MessageCreate, MessageUpdate


def get_message(db: Session, message_id: str) -> Optional[Message]:
    """Get a single message by ID"""
    return db.query(Message).filter(Message.id == message_id).first()


def get_messages_by_chat(db: Session, chat_id: str) -> List[Message]:
    """Get all messages for a specific chat"""
    return db.query(Message).filter(Message.chat_id == chat_id).order_by(Message.created_at.asc()).all()


def create_message(db: Session, message: MessageCreate) -> Message:
    """Create a new message"""
    db_message = Message(
        chat_id=message.chat_id,
        role=message.role,
        content=message.content,
        file_name=message.file_name,
        file_path=message.file_path,
        file_type=message.file_type,
        file_size=message.file_size,
        questionnaire_data=message.questionnaire_data
    )
    db.add(db_message)
    db.commit()
    db.refresh(db_message)
    return db_message


def update_message(db: Session, message_id: str, message: MessageUpdate) -> Optional[Message]:
    """Update a message's content and/or questionnaire data"""
    from sqlalchemy.orm.attributes import flag_modified

    db_message = get_message(db, message_id)
    if db_message:
        if message.content is not None:
            db_message.content = message.content
        if message.questionnaire_data is not None:
            db_message.questionnaire_data = message.questionnaire_data
            # Mark JSON field as modified to trigger SQLAlchemy change detection
            flag_modified(db_message, "questionnaire_data")
        db.commit()
        db.refresh(db_message)
    return db_message


def delete_message(db: Session, message_id: str) -> bool:
    """Delete a specific message"""
    db_message = get_message(db, message_id)
    if db_message:
        db.delete(db_message)
        db.commit()
        return True
    return False