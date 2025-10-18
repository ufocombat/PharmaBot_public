# app/api/v1/health.py
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.api.deps import get_db

router = APIRouter()


@router.get("")
async def health_check(db: Session = Depends(get_db)):
    """
    Health check endpoint
    Returns service status and database connectivity
    """
    try:
        # Test database connection
        db.execute(text("SELECT 1"))
        db_status = "connected"
    except Exception as e:
        db_status = f"error: {str(e)}"

    return {
        "status": "ok",
        "service": "PharmaBot API",
        "database": db_status
    }
