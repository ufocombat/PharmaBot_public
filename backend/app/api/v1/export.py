# app/api/v1/export.py
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Dict, Optional
from app.api.deps import get_db
from app.crud import system_settings as crud_settings
from app.crud import google_sheet_export as crud_export
from app.schemas.google_sheet_export import (
    GoogleSheetExportCreate,
    GoogleSheetExportResponse,
    GoogleSheetExportListResponse
)
from app.services.google_sheets import create_questionnaire_spreadsheet
import logging
import re

logger = logging.getLogger(__name__)

router = APIRouter()


class QuestionAnswerPair(BaseModel):
    """Question and answer pair"""
    question: str
    answer: str


class ExportToSheetsRequest(BaseModel):
    """Request to export questionnaire to Google Sheets"""
    questionnaire_name: str
    questions_and_answers: List[QuestionAnswerPair]
    chat_id: Optional[str] = None  # Add chat_id to link export to chat


class ExportToSheetsResponse(BaseModel):
    """Response from exporting to Google Sheets"""
    success: bool
    spreadsheet_id: str
    spreadsheet_url: str
    message: str
    folder_id: Optional[str] = None
    questionnaire_name: str
    questions_count: int
    export_id: str  # ID of the created export record


def extract_drug_name(questions_and_answers: List[QuestionAnswerPair]) -> Optional[str]:
    """
    Extract drug name from questions and answers

    Looks for common patterns like:
    - "Название препарата"
    - "Торговое название"
    - "Наименование препарата"
    """
    drug_name_patterns = [
        r"название\s+препарата",
        r"торговое\s+название",
        r"наименование\s+препарата",
        r"название",
        r"препарат"
    ]

    for qa in questions_and_answers:
        question_lower = qa.question.lower()
        for pattern in drug_name_patterns:
            if re.search(pattern, question_lower):
                # Found a question that likely contains drug name
                answer = qa.answer.strip()
                if answer and len(answer) < 200:  # Reasonable length for a drug name
                    return answer

    return None


def generate_export_title(questionnaire_name: str, drug_name: Optional[str]) -> str:
    """
    Generate a display title for the export

    Prefers: Drug Name - Questionnaire Name
    Falls back to: Questionnaire Name
    """
    if drug_name:
        return f"{drug_name} - {questionnaire_name}"
    return questionnaire_name


@router.post("/questionnaire/google-sheets", response_model=ExportToSheetsResponse)
async def export_questionnaire_to_google_sheets(
    request: ExportToSheetsRequest,
    db: Session = Depends(get_db)
):
    """
    Export questionnaire data to Google Sheets

    Creates a new Google Spreadsheet with two columns:
    - Column A: Question
    - Column B: Answer

    The spreadsheet will be created in the folder specified in Google Drive settings
    (if enabled and configured).
    """
    try:
        # Get Google Drive settings
        gdrive_settings = crud_settings.get_gdrive_settings(db)

        # Check if Google Drive is enabled
        if not gdrive_settings.get("enabled"):
            raise HTTPException(
                status_code=400,
                detail="Google Drive интеграция не включена. Включите её в настройках."
            )

        folder_id = gdrive_settings.get("folder_id")

        if not folder_id:
            raise HTTPException(
                status_code=400,
                detail="Google Drive Folder ID не указан. Настройте его в настройках."
            )

        # Validate request data
        if not request.questions_and_answers:
            raise HTTPException(
                status_code=400,
                detail="Нет данных для экспорта. Анкета пуста."
            )

        # Convert to list of tuples for service
        questions_and_answers = [
            (qa.question, qa.answer)
            for qa in request.questions_and_answers
        ]

        logger.info(f"Exporting questionnaire '{request.questionnaire_name}' to Google Sheets")
        logger.info(f"Questions count: {len(questions_and_answers)}")
        logger.info(f"Target folder ID: {folder_id}")

        # Create spreadsheet
        result = create_questionnaire_spreadsheet(
            questionnaire_name=request.questionnaire_name,
            questions_and_answers=questions_and_answers,
            folder_id=folder_id
        )

        if not result.get("success"):
            raise HTTPException(
                status_code=500,
                detail="Не удалось создать Google Spreadsheet"
            )

        logger.info(f"Successfully created spreadsheet: {result.get('spreadsheet_url')}")

        # Extract drug name from questions
        drug_name = extract_drug_name(request.questions_and_answers)
        logger.info(f"Extracted drug name: {drug_name}")

        # Generate display title
        title = generate_export_title(request.questionnaire_name, drug_name)

        # Save export record to database
        export_record = GoogleSheetExportCreate(
            title=title,
            questionnaire_name=request.questionnaire_name,
            drug_name=drug_name,
            spreadsheet_id=result["spreadsheet_id"],
            spreadsheet_url=result["spreadsheet_url"],
            chat_id=request.chat_id
        )

        db_export = crud_export.create_export(db, export_record)
        logger.info(f"Created export record in database: {db_export.id}")

        return ExportToSheetsResponse(
            success=result["success"],
            spreadsheet_id=result["spreadsheet_id"],
            spreadsheet_url=result["spreadsheet_url"],
            message=result.get("message", "Документ успешно создан в Google Sheets"),
            folder_id=folder_id,
            questionnaire_name=request.questionnaire_name,
            questions_count=len(questions_and_answers),
            export_id=db_export.id
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error exporting to Google Sheets: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Ошибка при экспорте в Google Sheets: {str(e)}"
        )


@router.get("/questionnaire/google-sheets/status")
async def check_google_sheets_export_status(db: Session = Depends(get_db)):
    """
    Check if Google Sheets export is available

    Returns information about Google Drive integration status
    """
    try:
        gdrive_settings = crud_settings.get_gdrive_settings(db)

        enabled = gdrive_settings.get("enabled", False)
        folder_id = gdrive_settings.get("folder_id")

        return {
            "available": enabled and folder_id is not None,
            "enabled": enabled,
            "folder_configured": folder_id is not None,
            "folder_id": folder_id if enabled else None,
            "message": (
                "Google Sheets экспорт доступен" if enabled and folder_id
                else "Настройте Google Drive в настройках для экспорта"
            )
        }

    except Exception as e:
        logger.error(f"Error checking export status: {e}")
        return {
            "available": False,
            "enabled": False,
            "folder_configured": False,
            "folder_id": None,
            "message": f"Ошибка проверки статуса: {str(e)}"
        }


@router.get("/google-sheets", response_model=GoogleSheetExportListResponse)
async def list_google_sheet_exports(
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """
    Get list of all Google Sheets exports

    Supports pagination and search by title, drug name, or questionnaire name
    """
    try:
        exports, total = crud_export.get_all_exports(db, skip=skip, limit=limit, search=search)

        return GoogleSheetExportListResponse(
            total=total,
            items=[GoogleSheetExportResponse.model_validate(exp) for exp in exports]
        )

    except Exception as e:
        logger.error(f"Error listing exports: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Ошибка получения списка экспортов: {str(e)}"
        )


@router.get("/google-sheets/{export_id}", response_model=GoogleSheetExportResponse)
async def get_google_sheet_export(
    export_id: str,
    db: Session = Depends(get_db)
):
    """
    Get a specific Google Sheets export by ID
    """
    try:
        export = crud_export.get_export_by_id(db, export_id)

        if not export:
            raise HTTPException(
                status_code=404,
                detail="Экспорт не найден"
            )

        return GoogleSheetExportResponse.model_validate(export)

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting export: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Ошибка получения экспорта: {str(e)}"
        )


@router.delete("/google-sheets/{export_id}")
async def delete_google_sheet_export(
    export_id: str,
    db: Session = Depends(get_db)
):
    """
    Delete a Google Sheets export record and optionally the file from Google Drive

    Steps:
    1. Get export record from DB
    2. Try to delete file from Google Drive (best effort)
    3. Delete record from database
    """
    try:
        # Get export record first
        export = crud_export.get_export_by_id(db, export_id)

        if not export:
            raise HTTPException(
                status_code=404,
                detail="Экспорт не найден"
            )

        # Try to delete from Google Drive
        drive_result = {"deleted_from_drive": False, "message": ""}
        try:
            from app.services.google_sheets import GoogleSheetsService
            sheets_service = GoogleSheetsService()
            drive_result = sheets_service.delete_spreadsheet_from_drive(export.spreadsheet_id)
            logger.info(f"Google Drive deletion result: {drive_result}")
        except Exception as e:
            logger.error(f"Error deleting from Google Drive (continuing anyway): {e}")

        # Delete from database
        success = crud_export.delete_export(db, export_id)

        if not success:
            raise HTTPException(
                status_code=500,
                detail="Не удалось удалить запись из базы данных"
            )

        message = "Экспорт удален из реестра"
        if drive_result.get("deleted_from_drive"):
            message += " и с Google Drive"

        return {
            "success": True,
            "message": message,
            "deleted_from_drive": drive_result.get("deleted_from_drive", False)
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting export: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Ошибка удаления экспорта: {str(e)}"
        )
