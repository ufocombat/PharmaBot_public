# app/api/v1/documents.py
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional
from app.api.deps import get_db
from app.schemas.document import DocumentResponse, DocumentCreate, DocumentUpdate
from app.models.document import Document
from app.services.document_analyzer import DocumentAnalyzer
from app.core.config import settings

router = APIRouter()


@router.get("", response_model=List[DocumentResponse])
def list_documents(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """
    Get list of all documents
    """
    documents = db.query(Document).filter(Document.is_active == True).offset(skip).limit(limit).all()
    return documents


@router.get("/by-sheet/{spreadsheet_id}", response_model=DocumentResponse)
def get_document_by_sheet_id(spreadsheet_id: str, db: Session = Depends(get_db)):
    """
    Get a document by Google Sheets spreadsheet ID
    """
    document = db.query(Document).filter(Document.google_sheet_id == spreadsheet_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found for this spreadsheet")
    return document


@router.get("/{document_id}", response_model=DocumentResponse)
def get_document(document_id: str, db: Session = Depends(get_db)):
    """
    Get a specific document by ID
    """
    document = db.query(Document).filter(Document.id == document_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    return document


@router.post("", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
def create_document(document: DocumentCreate, db: Session = Depends(get_db)):
    """
    Create a new document
    Phase 1: Just stores metadata, no actual file upload
    """
    db_document = Document(**document.model_dump())
    db.add(db_document)
    db.commit()
    db.refresh(db_document)
    return db_document


@router.patch("/{document_id}", response_model=DocumentResponse)
def update_document(
    document_id: str,
    document_update: DocumentUpdate,
    db: Session = Depends(get_db)
):
    """
    Update document metadata
    """
    db_document = db.query(Document).filter(Document.id == document_id).first()
    if not db_document:
        raise HTTPException(status_code=404, detail="Document not found")

    update_data = document_update.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_document, field, value)

    db.commit()
    db.refresh(db_document)
    return db_document


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(document_id: str, db: Session = Depends(get_db)):
    """
    Soft delete a document (set is_active to False)
    """
    db_document = db.query(Document).filter(Document.id == document_id).first()
    if not db_document:
        raise HTTPException(status_code=404, detail="Document not found")

    db_document.is_active = False
    db.commit()
    return None


@router.post("/{document_id}/analyze")
def analyze_document(document_id: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    Analyze pharmaceutical document and extract key information using ChatGPT

    Returns:
        Dictionary with analysis results including drug name, active substance, etc.
    """
    # Get document
    document = db.query(Document).filter(Document.id == document_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    # Check if document is indexed
    if document.index_status != "indexed" or not document.index_path:
        raise HTTPException(
            status_code=400,
            detail="Document must be indexed before analysis"
        )

    try:
        # Initialize analyzer
        analyzer = DocumentAnalyzer(openai_api_key=settings.OPENAI_API_KEY)

        # Analyze document
        result = analyzer.analyze_document(document.index_path)

        return result

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Analysis failed: {str(e)}"
        )


@router.post("/{document_id}/update-with-analysis")
async def update_message_with_analysis(
    document_id: str,
    request_data: Dict[str, Any],
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Update indexing message with combined analysis results

    Args:
        document_id: Document ID
        request_data: Dict containing chat_id, analysis, wasReused

    Returns:
        Updated message
    """
    from app.models.message import Message
    from app.services.event_bus import event_bus, ChatEvent

    chat_id = request_data.get("chatId")
    analysis = request_data.get("analysis")
    was_reused = request_data.get("wasReused", False)

    if not chat_id:
        raise HTTPException(status_code=400, detail="chatId is required")

    # Get document
    document = db.query(Document).filter(Document.id == document_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    # Find the indexing status message in this chat
    message = db.query(Message).filter(
        Message.chat_id == chat_id,
        Message.role == "ASSISTANT",
        Message.content.like("%проиндексирован%")
    ).order_by(Message.created_at.desc()).first()

    if not message:
        raise HTTPException(status_code=404, detail="Indexing message not found")

    # Create combined message content
    combined_content = _create_combined_message(
        document=document,
        analysis=analysis,
        was_reused=was_reused
    )

    # Update message
    message.content = combined_content
    db.commit()
    db.refresh(message)

    # Send SSE event
    await event_bus.publish(ChatEvent(
        chat_id=chat_id,
        event_type="message_updated",
        data={
            "id": message.id,
            "content": message.content,
            "updated_at": message.updated_at.isoformat() if message.updated_at else None
        }
    ))

    return {"success": True, "message_id": message.id}


def _create_combined_message(document: Document, analysis: Optional[Dict[str, Any]], was_reused: bool) -> str:
    """Create combined message with indexing info and analysis"""

    # Format file size
    file_size = document.size
    file_size_kb = file_size / 1024
    file_size_display = f"{file_size_kb:.1f} КБ" if file_size_kb < 1024 else f"{file_size_kb / 1024:.1f} МБ"

    # Header
    header = "📄 Документ уже был проиндексирован ранее" if was_reused else "✅ Документ успешно проиндексирован"

    # Build message in table format
    lines = [header, ""]

    # Technical info
    lines.append(f"Файл                    {document.name}")
    lines.append(f"Размер                  {file_size_display}")
    lines.append(f"Фрагментов              {document.chunk_count or 0}")
    status_text = "Использован существующий индекс" if was_reused else "Готов к поиску"
    lines.append(f"Статус                  {status_text}")

    # Analysis section
    if analysis and not analysis.get("error"):
        lines.append("")
        lines.append("🔍 Анализ содержимого")
        lines.append("")

        # Document type
        doc_type = analysis.get("documentType")
        if doc_type:
            lines.append(f"Тип документа           {doc_type}")

        # Drug name
        drug_name = analysis.get("drugName")
        if drug_name:
            lines.append(f"Препарат                {drug_name}")

        # Active substance
        active = analysis.get("activeSubstance")
        if active:
            lines.append(f"Действующее вещество    {active}")

        # Pharmacology group
        pharm_group = analysis.get("pharmacologyGroup")
        if pharm_group:
            lines.append(f"Фармакологическая группа    {pharm_group}")

        # Dosage form
        dosage = analysis.get("dosageForm")
        if dosage:
            lines.append(f"Форма выпуска           {dosage}")

        # Registration number
        reg_num = analysis.get("registrationNumber")
        if reg_num:
            lines.append(f"Регистрационный номер   {reg_num}")

        # Manufacturer
        manufacturer = analysis.get("manufacturer")
        if manufacturer:
            lines.append(f"Производитель           {manufacturer}")

        # ATC code
        atc = analysis.get("atcCode")
        if atc:
            lines.append(f"Код АТХ                 {atc}")

        # Warning for non-medical documents
        if doc_type and ("не медицинский" in doc_type.lower() or "не является" in doc_type.lower()):
            lines.append("")
            lines.append("⚠️ Внимание: Документ может не являться медицинской инструкцией.")
            lines.append("Результаты анализа могут быть неточными.")

    return "\n".join(lines)
