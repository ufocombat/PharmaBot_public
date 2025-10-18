# app/crud/system_settings.py
from sqlalchemy.orm import Session
from app.models.system_settings import SystemSettings
from typing import Optional


def get_system_settings(db: Session, key: str = "default") -> Optional[SystemSettings]:
    """Get system settings by key"""
    return db.query(SystemSettings).filter(SystemSettings.key == key).first()


def get_system_prompt(db: Session) -> str:
    """Get current system prompt or return default"""
    settings = get_system_settings(db)
    if settings:
        return settings.system_prompt

    # Return default if not found
    return """Ты эксперт по анализу медицинских инструкций и фармацевтических документов.

КОНТЕКСТ ИЗ ДОКУМЕНТА:
{context}

ВОПРОС ПОЛЬЗОВАТЕЛЯ:
{question}

ИНСТРУКЦИЯ:
На основе предоставленных фрагментов документа ответь на вопрос пользователя. Если информация есть в контексте - дай точный ответ. Если информации недостаточно, сообщи об этом.

ОТВЕТ:"""


def update_system_prompt(db: Session, new_prompt: str) -> SystemSettings:
    """Update system prompt"""
    settings = get_system_settings(db)

    if settings:
        # Update existing
        settings.system_prompt = new_prompt
    else:
        # Create new
        settings = SystemSettings(
            key="default",
            system_prompt=new_prompt
        )
        db.add(settings)

    db.commit()
    db.refresh(settings)
    return settings


def reset_system_prompt_to_default(db: Session) -> SystemSettings:
    """Reset system prompt to default value"""
    default_prompt = """Ты эксперт по анализу медицинских инструкций и фармацевтических документов.

КОНТЕКСТ ИЗ ДОКУМЕНТА:
{context}

ВОПРОС ПОЛЬЗОВАТЕЛЯ:
{question}

ИНСТРУКЦИЯ:
На основе предоставленных фрагментов документа ответь на вопрос пользователя. Если информация есть в контексте - дай точный ответ. Если информации недостаточно, сообщи об этом.

ОТВЕТ:"""

    return update_system_prompt(db, default_prompt)


def get_gdrive_settings(db: Session) -> dict:
    """Get Google Drive settings"""
    settings = get_system_settings(db)
    if settings:
        return {
            "folder_id": settings.google_drive_folder_id,
            "enabled": settings.google_drive_enabled or False
        }
    return {
        "folder_id": None,
        "enabled": False
    }


def update_gdrive_settings(db: Session, folder_id: Optional[str], enabled: bool) -> SystemSettings:
    """Update Google Drive settings"""
    settings = get_system_settings(db)

    if settings:
        # Update existing
        settings.google_drive_folder_id = folder_id
        settings.google_drive_enabled = enabled
    else:
        # Create new with default system prompt
        settings = SystemSettings(
            key="default",
            google_drive_folder_id=folder_id,
            google_drive_enabled=enabled
        )
        db.add(settings)

    db.commit()
    db.refresh(settings)
    return settings
