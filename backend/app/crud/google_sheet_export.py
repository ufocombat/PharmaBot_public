"""
CRUD operations for Google Sheets exports
"""
from sqlalchemy.orm import Session
from typing import Optional, List
from datetime import datetime

from app.models.google_sheet_export import GoogleSheetExport
from app.schemas.google_sheet_export import GoogleSheetExportCreate, GoogleSheetExportUpdate


def create_export(db: Session, export_data: GoogleSheetExportCreate) -> GoogleSheetExport:
    """
    Create a new Google Sheets export record
    """
    db_export = GoogleSheetExport(**export_data.model_dump())
    db.add(db_export)
    db.commit()
    db.refresh(db_export)
    return db_export


def get_export_by_id(db: Session, export_id: str) -> Optional[GoogleSheetExport]:
    """
    Get export record by ID
    """
    return db.query(GoogleSheetExport).filter(GoogleSheetExport.id == export_id).first()


def get_export_by_spreadsheet_id(db: Session, spreadsheet_id: str) -> Optional[GoogleSheetExport]:
    """
    Get export record by Google Sheets spreadsheet ID
    """
    return db.query(GoogleSheetExport).filter(
        GoogleSheetExport.spreadsheet_id == spreadsheet_id
    ).first()


def get_exports_by_chat(db: Session, chat_id: str) -> List[GoogleSheetExport]:
    """
    Get all exports for a specific chat
    """
    return db.query(GoogleSheetExport).filter(
        GoogleSheetExport.chat_id == chat_id
    ).order_by(GoogleSheetExport.created_at.desc()).all()


def get_all_exports(
    db: Session,
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = None
) -> tuple[List[GoogleSheetExport], int]:
    """
    Get all exports with pagination and optional search

    Returns:
        tuple: (list of exports, total count)
    """
    query = db.query(GoogleSheetExport)

    # Apply search filter if provided
    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            (GoogleSheetExport.title.ilike(search_filter)) |
            (GoogleSheetExport.drug_name.ilike(search_filter)) |
            (GoogleSheetExport.questionnaire_name.ilike(search_filter))
        )

    # Get total count
    total = query.count()

    # Apply pagination and ordering
    exports = query.order_by(
        GoogleSheetExport.created_at.desc()
    ).offset(skip).limit(limit).all()

    return exports, total


def update_export(
    db: Session,
    export_id: str,
    update_data: GoogleSheetExportUpdate
) -> Optional[GoogleSheetExport]:
    """
    Update export record
    """
    db_export = get_export_by_id(db, export_id)
    if not db_export:
        return None

    update_dict = update_data.model_dump(exclude_unset=True)
    for field, value in update_dict.items():
        setattr(db_export, field, value)

    db_export.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(db_export)
    return db_export


def delete_export(db: Session, export_id: str) -> bool:
    """
    Delete export record
    """
    db_export = get_export_by_id(db, export_id)
    if not db_export:
        return False

    db.delete(db_export)
    db.commit()
    return True
