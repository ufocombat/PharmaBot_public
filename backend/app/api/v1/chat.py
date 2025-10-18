# app/api/v1/chat.py
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import text
from typing import List
from pathlib import Path
import shutil
import logging
import time
from app.api.deps import get_db
from app.schemas.chat import ChatResponse, ChatCreate, ChatUpdate, ChatWithMessages
from app.schemas.message import MessageResponse, MessageCreate, MessageUpdate
from app.crud import chat as chat_crud
from app.crud import message as message_crud
from app.crud import system_settings as settings_crud
from app.services.rag_service import RAGService
from app.services.llm_service import LLMService
from app.models.document import Document
from app.core.config import settings

# Configure logging
logger = logging.getLogger(__name__)

router = APIRouter()


@router.get("", response_model=List[ChatResponse])
def list_chats(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """
    Get list of all chats
    """
    chats = chat_crud.get_chats(db, skip, limit)
    return chats


@router.delete("/clear-all", status_code=status.HTTP_204_NO_CONTENT)
def clear_all_chats(db: Session = Depends(get_db)):
    """
    Clear all chats, messages, documents and their files

    This endpoint implements the full cleanup procedure from 03_chats_delete.md:
    1. Delete all uploaded files from uploads/
    2. Delete all FAISS indexes from indexes/
    3. Delete all messages from database
    4. Delete all chats from database
    5. Delete all documents from database
    """
    try:
        # Get upload and index directories
        # __file__ is backend/app/api/v1/chat.py
        # parent = v1, parent.parent = api, parent.parent.parent = app, parent.parent.parent.parent = backend
        backend_dir = Path(__file__).resolve().parent.parent.parent.parent
        upload_dir = backend_dir / "uploads"
        index_dir = backend_dir / "indexes"

        # 1. Delete all uploaded files
        if upload_dir.exists():
            for file in upload_dir.glob("*"):
                if file.is_file():
                    file.unlink()

        # 2. Delete all FAISS indexes
        if index_dir.exists():
            for item in index_dir.iterdir():
                if item.is_dir():
                    shutil.rmtree(item)
                elif item.is_file():
                    item.unlink()

        # 3. Delete all messages (will cascade to other tables if needed)
        db.execute(text("DELETE FROM messages"))

        # 4. Delete all chats
        db.execute(text("DELETE FROM chats"))

        # 5. Delete all documents
        db.execute(text("DELETE FROM documents"))

        # Commit all changes
        db.commit()

        return None

    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Failed to clear all data: {str(e)}"
        )


@router.get("/{chat_id}", response_model=ChatWithMessages)
def get_chat(chat_id: str, db: Session = Depends(get_db)):
    """
    Get a specific chat with all messages
    """
    chat = chat_crud.get_chat(db, chat_id)
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")
    return chat


@router.post("", response_model=ChatResponse, status_code=status.HTTP_201_CREATED)
def create_chat(chat: ChatCreate, db: Session = Depends(get_db)):
    """
    Create a new chat session
    """
    return chat_crud.create_chat(db, chat)


@router.patch("/{chat_id}", response_model=ChatResponse)
def update_chat(
    chat_id: str,
    chat_update: ChatUpdate,
    db: Session = Depends(get_db)
):
    """
    Update chat metadata (e.g., title)
    """
    db_chat = chat_crud.update_chat(db, chat_id, chat_update)
    if not db_chat:
        raise HTTPException(status_code=404, detail="Chat not found")
    return db_chat


@router.delete("/{chat_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_chat(chat_id: str, db: Session = Depends(get_db)):
    """
    Delete a chat and all its messages
    """
    success = chat_crud.delete_chat(db, chat_id)
    if not success:
        raise HTTPException(status_code=404, detail="Chat not found")
    return None


# Message endpoints
@router.post("/{chat_id}/messages", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
def create_message(
    chat_id: str,
    message: MessageCreate,
    db: Session = Depends(get_db)
):
    """
    Add a message to a chat with RAG-based AI response

    When user sends a message:
    1. Save user message
    2. Get document associated with chat
    3. Find relevant chunks using FAISS
    4. Generate AI response with context
    5. Save and return AI response
    """
    # Verify chat exists
    chat = chat_crud.get_chat(db, chat_id)
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")

    # Override chat_id to ensure consistency
    message.chat_id = chat_id

    # Save user message
    user_message = message_crud.create_message(db, message)

    # If this is a user message and chat has a document, generate AI response
    if message.role == "user" and chat.document_id:
        try:
            logger.info("\n" + "🌟" * 40)
            logger.info("🚀 НАЧАЛО ОБРАБОТКИ СООБЩЕНИЯ В ЧАТЕ")
            logger.info("🌟" * 40)
            logger.info(f"Chat ID: {chat_id}")
            logger.info(f"Вопрос пользователя: {message.content}")

            start_time = time.time()

            # Get document
            document = db.query(Document).filter(Document.id == chat.document_id).first()

            if not document:
                raise HTTPException(status_code=404, detail="Document not found")

            logger.info(f"📄 Документ: {document.name} (ID: {document.id})")

            # Check if document is indexed
            if document.index_status != "indexed" or not document.index_path:
                raise HTTPException(
                    status_code=400,
                    detail="Document is not indexed yet. Please wait for indexing to complete."
                )

            logger.info(f"✅ Документ проиндексирован: {document.index_path}")

            # Get custom system prompt from database
            system_prompt = settings_crud.get_system_prompt(db)

            # Initialize RAG service
            rag_service = RAGService(openai_api_key=settings.OPENAI_API_KEY)

            # Get relevant chunks and prepare prompt with custom system prompt
            rag_data = rag_service.prepare_rag_request(
                index_path=document.index_path,
                question=message.content,
                k=6,  # Number of chunks to retrieve
                system_prompt_template=system_prompt  # Use custom prompt from DB
            )

            # Initialize LLM service
            llm_service = LLMService(openai_api_key=settings.OPENAI_API_KEY)

            # Generate response using ChatGPT with RAG context
            ai_response_content = llm_service.generate_response(rag_data['prompt'])

            # Create AI response message
            ai_message = MessageCreate(
                chat_id=chat_id,
                role="assistant",
                content=ai_response_content
            )

            # Save AI response to database
            message_crud.create_message(db, ai_message)

            total_time = time.time() - start_time

            logger.info("\n" + "🌟" * 40)
            logger.info("✅ ОБРАБОТКА СООБЩЕНИЯ ЗАВЕРШЕНА")
            logger.info("🌟" * 40)
            logger.info(f"⏱️  Общее время обработки: {total_time:.2f} сек")
            logger.info(f"📊 Использовано чанков: {rag_data['chunk_count']}")
            logger.info(f"💬 Длина ответа: {len(ai_response_content)} символов")
            logger.info("🌟" * 40 + "\n")

            # Return user message so it appears in chat
            return user_message

        except ValueError as e:
            # Configuration error - save error but return user message
            error_message = MessageCreate(
                chat_id=chat_id,
                role="assistant",
                content=f"Ошибка конфигурации: {str(e)}"
            )
            message_crud.create_message(db, error_message)
            return user_message
        except HTTPException:
            # Re-raise HTTP exceptions
            raise
        except Exception as e:
            # LLM or RAG processing error - save error but return user message
            error_message = MessageCreate(
                chat_id=chat_id,
                role="assistant",
                content=f"Извините, произошла ошибка при обработке вашего вопроса: {str(e)}"
            )
            message_crud.create_message(db, error_message)
            return user_message

    return user_message


@router.get("/{chat_id}/messages", response_model=List[MessageResponse])
def list_messages(
    chat_id: str,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """
    Get all messages for a specific chat
    """
    # Verify chat exists
    chat = chat_crud.get_chat(db, chat_id)
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")

    messages = message_crud.get_messages_by_chat(db, chat_id)
    return messages


@router.delete("/{chat_id}/messages", status_code=status.HTTP_204_NO_CONTENT)
def clear_chat_messages(chat_id: str, db: Session = Depends(get_db)):
    """
    Clear all messages from a chat
    """
    chat = chat_crud.get_chat(db, chat_id)
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")

    chat_crud.clear_chat_messages(db, chat_id)
    return None


@router.patch("/messages/{message_id}", response_model=MessageResponse)
def update_message(
    message_id: str,
    message_update: MessageUpdate,
    db: Session = Depends(get_db)
):
    """
    Update a specific message's content
    """
    db_message = message_crud.update_message(db, message_id, message_update)
    if not db_message:
        raise HTTPException(status_code=404, detail="Message not found")
    return db_message


@router.delete("/messages/{message_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_message(message_id: str, db: Session = Depends(get_db)):
    """
    Delete a specific message
    """
    success = message_crud.delete_message(db, message_id)
    if not success:
        raise HTTPException(status_code=404, detail="Message not found")
    return None
