# app/crud/chat.py
from sqlalchemy.orm import Session
from typing import List, Optional
from app.models.chat import Chat
from app.models.message import Message
from app.schemas.chat import ChatCreate, ChatUpdate


def get_chat(db: Session, chat_id: str) -> Optional[Chat]:
    """Get a single chat by ID"""
    return db.query(Chat).filter(Chat.id == chat_id).first()


def get_chats(db: Session, skip: int = 0, limit: int = 100) -> List[Chat]:
    """Get all chats with pagination"""
    return db.query(Chat).order_by(Chat.updated_at.desc()).offset(skip).limit(limit).all()


def create_chat(db: Session, chat: ChatCreate) -> Chat:
    """Create a new chat"""
    db_chat = Chat(title=chat.title)
    db.add(db_chat)
    db.commit()
    db.refresh(db_chat)
    return db_chat


def update_chat(db: Session, chat_id: str, chat: ChatUpdate) -> Optional[Chat]:
    """Update a chat's title"""
    db_chat = get_chat(db, chat_id)
    if db_chat:
        if chat.title is not None:
            db_chat.title = chat.title
        db.commit()
        db.refresh(db_chat)
    return db_chat


def delete_chat(db: Session, chat_id: str) -> bool:
    """
    Delete a chat and all its messages.

    IMPORTANT: Documents, files, and indexes are NOT deleted to enable reuse.
    When the same file is uploaded again, the existing index will be reused
    based on file hash, saving time and resources.
    """
    db_chat = get_chat(db, chat_id)
    if db_chat:
        # Simply delete the chat
        # Messages will be cascade deleted due to relationship configuration
        # Documents, files, and indexes remain untouched for future reuse
        db.delete(db_chat)
        db.commit()
        print(f"Deleted chat {chat_id} (documents and indexes preserved for reuse)")
        return True
    return False


def clear_chat_messages(db: Session, chat_id: str) -> bool:
    """Clear all messages from a chat"""
    db_chat = get_chat(db, chat_id)
    if db_chat:
        db.query(Message).filter(Message.chat_id == chat_id).delete()
        db.commit()
        return True
    return False