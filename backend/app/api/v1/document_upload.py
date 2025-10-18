# app/api/v1/document_upload.py
"""
API endpoints for document upload with FAISS indexing
"""
from fastapi import APIRouter, UploadFile, File, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pathlib import Path
from datetime import datetime
import os
import uuid

from app.api.deps import get_db
from app.models.document import Document
from app.services.document_indexer import DocumentIndexer
from app.schemas.document import DocumentResponse


router = APIRouter()

# Upload and index directories
UPLOAD_DIR = Path("/Users/ufo/save/Python.tmp/PharmaBot/backend/uploads")
INDEX_DIR = Path("/Users/ufo/save/Python.tmp/PharmaBot/backend/indexes")
UPLOAD_DIR.mkdir(exist_ok=True)
INDEX_DIR.mkdir(exist_ok=True)

# Allowed file types
ALLOWED_EXTENSIONS = {".pdf"}
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB


@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_and_index_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    """
    Upload a PDF document and create FAISS index synchronously

    Process:
    1. Validate file (PDF, size limit)
    2. Save PDF to uploads directory
    3. Create database record (status="indexing")
    4. Extract text and create FAISS index
    5. Update database with index info (status="indexed")

    Returns:
        Document record with indexing status
    """
    # 1. Validate file extension
    file_ext = os.path.splitext(file.filename)[1].lower()
    if file_ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Only PDF files are allowed. Got: {file_ext}"
        )

    # 2. Read file content and validate size
    content = await file.read()
    file_size = len(content)

    if file_size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"File too large. Maximum size: {MAX_FILE_SIZE / 1024 / 1024} MB"
        )

    if file_size == 0:
        raise HTTPException(status_code=400, detail="File is empty")

    # 3. Generate unique filenames
    document_id = str(uuid.uuid4())
    unique_filename = f"{document_id}{file_ext}"
    file_path = UPLOAD_DIR / unique_filename
    index_path = INDEX_DIR / document_id

    # 4. Save file to disk
    try:
        with open(file_path, "wb") as f:
            f.write(content)
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to save file: {str(e)}"
        )

    # 5. Create database record with status="indexing"
    db_document = Document(
        id=document_id,
        name=file.filename,
        file_path=str(file_path),
        size=file_size,
        index_status="indexing",
        index_path=None,  # Will be set after indexing
        embedding_model="text-embedding-ada-002"
    )
    db.add(db_document)
    db.commit()
    db.refresh(db_document)

    # 6. Perform indexing synchronously
    try:
        from app.core.config import settings
        indexer = DocumentIndexer(openai_api_key=settings.OPENAI_API_KEY)

        result = indexer.index_document(
            document_id=document_id,
            pdf_path=str(file_path),
            index_dir=str(index_path)
        )

        # 7. Update document with indexing results
        db_document.index_status = "indexed"
        db_document.index_path = result["index_path"]
        db_document.chunk_count = result["chunk_count"]
        db_document.index_created_at = datetime.utcnow()
        db_document.index_error = None

        db.commit()
        db.refresh(db_document)

    except Exception as e:
        # If indexing fails, update status to "failed"
        db_document.index_status = "failed"
        db_document.index_error = str(e)
        db.commit()
        db.refresh(db_document)

        # Return document even if indexing failed, so user knows what happened
        # Don't raise exception - file is uploaded successfully

    return db_document


@router.get("/{document_id}/status", response_model=DocumentResponse)
def get_document_status(document_id: str, db: Session = Depends(get_db)):
    """
    Get indexing status of a document

    Returns document with fields:
    - index_status: "pending", "indexing", "indexed", "failed"
    - chunk_count: Number of text chunks (if indexed)
    - index_error: Error message (if failed)
    """
    document = db.query(Document).filter(Document.id == document_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    return document


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document_and_index(document_id: str, db: Session = Depends(get_db)):
    """
    Delete document file and FAISS index

    Removes:
    - Database record
    - PDF file from uploads/
    - FAISS index from indexes/
    """
    document = db.query(Document).filter(Document.id == document_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    # Delete PDF file
    if document.file_path:
        file_path = Path(document.file_path)
        if file_path.exists():
            try:
                os.remove(file_path)
            except Exception as e:
                print(f"Error deleting file {file_path}: {e}")

    # Delete FAISS index
    if document.index_path:
        DocumentIndexer.delete_index(document.index_path)

    # Delete database record
    db.delete(document)
    db.commit()

    return None
