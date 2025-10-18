# app/api/deps.py
from typing import Generator
from sqlalchemy.orm import Session
from app.db.session import SessionLocal


def get_db() -> Generator:
    """
    Dependency for getting database session in API routes
    """
    try:
        db = SessionLocal()
        yield db
    finally:
        db.close()
