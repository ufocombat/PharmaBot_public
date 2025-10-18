# app/api/v1/settings.py
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Literal
import os
import json
from pathlib import Path
from app.api.deps import get_db
from app.crud import system_settings as crud_settings

router = APIRouter()

# Path to settings file
SETTINGS_FILE = Path(__file__).resolve().parent.parent.parent / "config" / "model_settings.json"

# Available models
LLM_MODELS = ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "gpt-3.5-turbo"]
EMBEDDING_MODELS = ["text-embedding-3-large", "text-embedding-3-small", "text-embedding-ada-002"]


class ModelSettings(BaseModel):
    llm_model: str
    embedding_model: str


def load_settings() -> ModelSettings:
    """Load model settings from file or return defaults"""
    if SETTINGS_FILE.exists():
        try:
            with open(SETTINGS_FILE, 'r') as f:
                data = json.load(f)
                return ModelSettings(**data)
        except Exception:
            pass

    # Default settings
    return ModelSettings(
        llm_model="gpt-4o-mini",
        embedding_model="text-embedding-3-large"
    )


def save_settings(settings: ModelSettings):
    """Save model settings to file"""
    SETTINGS_FILE.parent.mkdir(exist_ok=True)
    with open(SETTINGS_FILE, 'w') as f:
        json.dump(settings.dict(), f, indent=2)


@router.get("/models", response_model=dict)
def get_available_models():
    """
    Get list of available models
    """
    return {
        "llm_models": LLM_MODELS,
        "embedding_models": EMBEDDING_MODELS
    }


@router.get("/models/current", response_model=ModelSettings)
def get_current_models():
    """
    Get currently configured models
    """
    return load_settings()


@router.post("/models", response_model=ModelSettings)
def update_models(settings: ModelSettings):
    """
    Update model settings
    """
    # Validate models
    if settings.llm_model not in LLM_MODELS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid LLM model. Available: {', '.join(LLM_MODELS)}"
        )

    if settings.embedding_model not in EMBEDDING_MODELS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid embedding model. Available: {', '.join(EMBEDDING_MODELS)}"
        )

    # Save settings
    save_settings(settings)

    return settings


# ============================================================================
# System Prompt Settings
# ============================================================================

class SystemPromptResponse(BaseModel):
    """Response model for system prompt"""
    prompt: str
    placeholders: list[str] = ["{context}", "{question}"]
    description: str = "Системный промпт используется для формирования запросов к LLM"


class SystemPromptUpdateRequest(BaseModel):
    """Request model for updating system prompt"""
    prompt: str


@router.get("/prompt", response_model=SystemPromptResponse)
def get_system_prompt(db: Session = Depends(get_db)):
    """
    Get current system prompt template

    The prompt should contain {context} and {question} placeholders
    """
    prompt = crud_settings.get_system_prompt(db)

    return SystemPromptResponse(
        prompt=prompt,
        placeholders=["{context}", "{question}"],
        description="Системный промпт используется для формирования запросов к LLM при обработке вопросов пользователя"
    )


@router.put("/prompt", response_model=SystemPromptResponse)
def update_system_prompt(
    request: SystemPromptUpdateRequest,
    db: Session = Depends(get_db)
):
    """
    Update system prompt template

    The prompt MUST contain {context} and {question} placeholders
    """
    # Validate that prompt contains required placeholders
    if "{context}" not in request.prompt:
        raise HTTPException(
            status_code=400,
            detail="Промпт должен содержать плейсхолдер {context}"
        )

    if "{question}" not in request.prompt:
        raise HTTPException(
            status_code=400,
            detail="Промпт должен содержать плейсхолдер {question}"
        )

    # Validate prompt length
    if len(request.prompt) < 50:
        raise HTTPException(
            status_code=400,
            detail="Промпт слишком короткий (минимум 50 символов)"
        )

    if len(request.prompt) > 5000:
        raise HTTPException(
            status_code=400,
            detail="Промпт слишком длинный (максимум 5000 символов)"
        )

    # Update prompt in database
    crud_settings.update_system_prompt(db, request.prompt)

    return SystemPromptResponse(
        prompt=request.prompt,
        placeholders=["{context}", "{question}"],
        description="Системный промпт обновлен успешно"
    )


@router.post("/prompt/reset", response_model=SystemPromptResponse)
def reset_system_prompt_to_default(db: Session = Depends(get_db)):
    """
    Reset system prompt to default value
    """
    settings = crud_settings.reset_system_prompt_to_default(db)

    return SystemPromptResponse(
        prompt=settings.system_prompt,
        placeholders=["{context}", "{question}"],
        description="Системный промпт сброшен к значению по умолчанию"
    )


# ============================================================================
# Google Drive Settings
# ============================================================================

class GoogleDriveSettingsResponse(BaseModel):
    """Response model for Google Drive settings"""
    folder_id: str | None = None
    enabled: bool = False


class GoogleDriveSettingsUpdateRequest(BaseModel):
    """Request model for updating Google Drive settings"""
    folder_id: str | None = None
    enabled: bool


@router.get("/gdrive", response_model=GoogleDriveSettingsResponse)
def get_google_drive_settings(db: Session = Depends(get_db)):
    """
    Get current Google Drive settings
    """
    settings = crud_settings.get_gdrive_settings(db)
    return GoogleDriveSettingsResponse(**settings)


@router.put("/gdrive", response_model=GoogleDriveSettingsResponse)
def update_google_drive_settings(
    request: GoogleDriveSettingsUpdateRequest,
    db: Session = Depends(get_db)
):
    """
    Update Google Drive settings

    folder_id should be extracted from Google Drive URL:
    https://drive.google.com/drive/u/0/folders/1P3w5NvYKwFTIUJe-_M3dYFzrjtrxQt5a
    -> 1P3w5NvYKwFTIUJe-_M3dYFzrjtrxQt5a
    """
    # Validate folder_id if provided and enabled
    if request.enabled and request.folder_id:
        # Basic validation - folder ID should be alphanumeric with hyphens and underscores
        import re
        if not re.match(r'^[a-zA-Z0-9_-]+$', request.folder_id):
            raise HTTPException(
                status_code=400,
                detail="Неверный формат Google Drive Folder ID"
            )

        if len(request.folder_id) < 10:
            raise HTTPException(
                status_code=400,
                detail="Google Drive Folder ID слишком короткий"
            )

    # If disabled, clear folder_id
    folder_id = request.folder_id if request.enabled else None

    # Update settings
    settings = crud_settings.update_gdrive_settings(db, folder_id, request.enabled)

    return GoogleDriveSettingsResponse(
        folder_id=settings.google_drive_folder_id,
        enabled=settings.google_drive_enabled
    )


@router.post("/gdrive/test")
def test_google_drive_connection(db: Session = Depends(get_db)):
    """
    Test connection to Google Drive

    This is a placeholder for future implementation.
    Will require Google Drive API credentials setup.
    """
    settings = crud_settings.get_gdrive_settings(db)

    if not settings.get("enabled"):
        raise HTTPException(
            status_code=400,
            detail="Google Drive интеграция не включена"
        )

    if not settings.get("folder_id"):
        raise HTTPException(
            status_code=400,
            detail="Google Drive Folder ID не указан"
        )

    # TODO: Implement actual Google Drive API test
    # For now, just return success if settings are configured
    return {
        "success": True,
        "message": "Настройки Google Drive сохранены. API интеграция будет реализована позже.",
        "folder_id": settings.get("folder_id")
    }
