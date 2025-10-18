# app/api/v1/upload.py
from fastapi import APIRouter, UploadFile, File, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import Optional
from datetime import datetime
import os
import uuid
from pathlib import Path
import asyncio
import hashlib

from app.api.deps import get_db
from app.crud import chat as chat_crud
from app.crud import message as message_crud
from app.schemas.message import MessageCreate, FileUploadResponse, MessageResponse
from app.models.message import MessageRole, Message
from app.models.document import Document
from app.services.document_indexer import DocumentIndexer
from app.services.event_bus import event_bus, ChatEvent
from app.core.config import settings

router = APIRouter()

# Upload and index directories
UPLOAD_DIR = Path("/Users/ufo/save/Python.tmp/PharmaBot/backend/uploads")
INDEX_DIR = Path("/Users/ufo/save/Python.tmp/PharmaBot/backend/indexes")
UPLOAD_DIR.mkdir(exist_ok=True)
INDEX_DIR.mkdir(exist_ok=True)

# Allowed file types
ALLOWED_EXTENSIONS = {".pdf"}
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB


@router.post("/{chat_id}/upload", response_model=FileUploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_file_to_chat(
    chat_id: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    """
    Upload a PDF file to chat and create a message with file attachment
    """
    # Verify chat exists
    chat = chat_crud.get_chat(db, chat_id)
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")

    # Validate file extension
    file_ext = os.path.splitext(file.filename)[1].lower()
    if file_ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Only PDF files are allowed. Got: {file_ext}"
        )

    # Read file content
    content = await file.read()
    file_size = len(content)

    # Validate file size
    if file_size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"File too large. Maximum size: {MAX_FILE_SIZE / 1024 / 1024} MB"
        )

    # Calculate SHA-256 hash for deduplication
    file_hash = hashlib.sha256(content).hexdigest()

    # Check if file with same hash already exists and is indexed
    existing_document = db.query(Document).filter(
        Document.file_hash == file_hash,
        Document.index_status == "indexed"
    ).first()

    if existing_document:
        # File already exists and indexed - reuse it!
        document_id = existing_document.id
        file_path = Path(existing_document.file_path)
        index_path = Path(existing_document.index_path) if existing_document.index_path else None

        # Use existing document without re-indexing
        db_document = existing_document
        file_size_kb = file_size / 1024
        file_size_display = f"{file_size_kb:.1f} КБ" if file_size_kb < 1024 else f"{file_size_kb / 1024:.1f} МБ"

        # Link document to chat for RAG
        chat.document_id = existing_document.id
        db.commit()

        # Create user message with file attachment
        message_data = MessageCreate(
            chat_id=chat_id,
            role=MessageRole.USER,
            content=f"Прикреплен документ: {file.filename}",
            file_name=file.filename,
            file_path=str(file_path),
            file_type=file.content_type or "application/pdf",
            file_size=str(file_size)
        )
        user_message = message_crud.create_message(db, message_data)

        # Create message indicating file was already indexed (no re-indexing needed)
        reuse_message_data = MessageCreate(
            chat_id=chat_id,
            role=MessageRole.ASSISTANT,
            content=(
                f"✅ Документ уже был проиндексирован ранее\n\n"
                f"Файл: {file.filename}\n"
                f"Размер: {file_size_display}\n"
                f"Фрагментов: {existing_document.chunk_count}\n"
                f"Статус: Использован существующий индекс\n\n"
                f"Теперь вы можете задавать вопросы по документу."
            )
        )
        reuse_message = message_crud.create_message(db, reuse_message_data)

        # Send SSE event for typewriter effect
        await event_bus.publish(ChatEvent(
            chat_id=chat_id,
            event_type="message_updated",
            data={
                "id": reuse_message.id,
                "content": reuse_message.content,
                "updated_at": reuse_message.updated_at.isoformat() if reuse_message.updated_at else None
            }
        ))

        db.refresh(user_message)
        db.refresh(reuse_message)

        return FileUploadResponse(
            user_message=MessageResponse.model_validate(user_message),
            status_message=MessageResponse.model_validate(reuse_message),
            document_id=db_document.id,
            reused_existing=True
        )

    # New file - proceed with upload and indexing
    document_id = str(uuid.uuid4())
    unique_filename = f"{document_id}{file_ext}"
    file_path = UPLOAD_DIR / unique_filename
    index_path = INDEX_DIR / document_id

    # Save file
    try:
        with open(file_path, "wb") as f:
            f.write(content)
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to save file: {str(e)}"
        )

    # Create Document record for indexing
    db_document = Document(
        id=document_id,
        name=file.filename,
        file_path=str(file_path),
        file_hash=file_hash,  # Store hash for future deduplication
        size=file_size,
        index_status="indexing",
        embedding_model="text-embedding-ada-002"
    )
    db.add(db_document)
    db.commit()

    # Create user message with file attachment
    message_data = MessageCreate(
        chat_id=chat_id,
        role=MessageRole.USER,
        content=f"Прикреплен документ: {file.filename}",
        file_name=file.filename,
        file_path=str(file_path),
        file_type=file.content_type or "application/pdf",
        file_size=str(file_size)
    )
    user_message = message_crud.create_message(db, message_data)

    # Format file size for display
    file_size_kb = file_size / 1024
    file_size_display = f"{file_size_kb:.1f} КБ" if file_size_kb < 1024 else f"{file_size_kb / 1024:.1f} МБ"

    # Create system message about indexing start
    indexing_message_data = MessageCreate(
        chat_id=chat_id,
        role=MessageRole.ASSISTANT,  # Using ASSISTANT for system messages
        content=f"⚙️ Индексация документа {file.filename} ({file_size_display})..."
    )
    indexing_message = message_crud.create_message(db, indexing_message_data)

    # ===== КЛЮЧЕВОЕ ИЗМЕНЕНИЕ: Запустить индексацию в фоне =====
    asyncio.create_task(
        index_document_background(
            document_id=document_id,
            pdf_path=str(file_path),
            index_path=str(index_path),
            chat_id=chat_id,
            message_id=indexing_message.id,
            filename=file.filename,
            file_size_display=file_size_display
        )
    )

    # Сразу вернуть ответ (не ждать индексацию!)
    db.refresh(user_message)
    db.refresh(indexing_message)

    return FileUploadResponse(
        user_message=MessageResponse.model_validate(user_message),
        status_message=MessageResponse.model_validate(indexing_message),
        document_id=db_document.id,
        reused_existing=False
    )


async def index_document_background(
    document_id: str,
    pdf_path: str,
    index_path: str,
    chat_id: str,
    message_id: str,
    filename: str,
    file_size_display: str
):
    """
    Background task for document indexing
    Updates message and sends SSE event on completion
    """
    from app.db.session import SessionLocal

    # Create new DB session for background task
    db = SessionLocal()

    try:
        # Perform indexing
        indexer = DocumentIndexer(openai_api_key=settings.OPENAI_API_KEY)

        result = indexer.index_document(
            document_id=document_id,
            pdf_path=pdf_path,
            index_dir=index_path
        )

        # Update document in DB
        document = db.query(Document).filter(Document.id == document_id).first()
        if document:
            document.index_status = "indexed"
            document.index_path = result["index_path"]
            document.chunk_count = result["chunk_count"]
            document.index_created_at = datetime.utcnow()
            db.commit()

        # Link document to chat for RAG
        from app.models.chat import Chat
        chat = db.query(Chat).filter(Chat.id == chat_id).first()
        if chat:
            chat.document_id = document_id
            db.commit()

        # Update message in DB with formatted table-like output
        message = db.query(Message).filter(Message.id == message_id).first()
        if message:
            new_content = (
                f"✅ Документ успешно проиндексирован\n\n"
                f"Файл: {filename}\n"
                f"Размер: {file_size_display}\n"
                f"Фрагментов: {result['chunk_count']}\n"
                f"Статус: Готов к поиску\n\n"
                f"Теперь вы можете задавать вопросы по документу."
            )
            message.content = new_content
            db.commit()
            db.refresh(message)

            # ===== Отправить SSE событие =====
            await event_bus.publish(ChatEvent(
                chat_id=chat_id,
                event_type="message_updated",
                data={
                    "id": message.id,
                    "content": message.content,
                    "updated_at": message.updated_at.isoformat() if message.updated_at else None
                }
            ))

    except Exception as e:
        # Update with error
        document = db.query(Document).filter(Document.id == document_id).first()
        if document:
            document.index_status = "failed"
            document.index_error = str(e)
            db.commit()

        message = db.query(Message).filter(Message.id == message_id).first()
        if message:
            message.content = f"❌ Ошибка индексации: {str(e)}"
            db.commit()
            db.refresh(message)

            # Отправить SSE событие об ошибке
            await event_bus.publish(ChatEvent(
                chat_id=chat_id,
                event_type="message_updated",
                data={
                    "id": message.id,
                    "content": message.content,
                    "updated_at": message.updated_at.isoformat() if message.updated_at else None
                }
            ))

    finally:
        db.close()

@router.get("/files/{message_id}")
async def download_file(
    message_id: str,
    db: Session = Depends(get_db)
):
    """
    Download/view file attached to a message
    """
    from fastapi.responses import FileResponse
    from urllib.parse import quote

    # Get message
    message = message_crud.get_message(db, message_id)
    if not message:
        raise HTTPException(status_code=404, detail="Message not found")

    if not message.file_path:
        raise HTTPException(status_code=404, detail="No file attached to this message")

    # Check if file exists
    file_path = Path(message.file_path)
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found on disk")

    # Encode filename for Content-Disposition header (RFC 5987)
    encoded_filename = quote(message.file_name)

    # Return file for viewing in browser
    return FileResponse(
        path=str(file_path),
        media_type=message.file_type or "application/pdf",
        headers={
            "Content-Disposition": f"inline; filename*=UTF-8''{encoded_filename}"
        }
    )
