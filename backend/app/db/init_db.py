# app/db/init_db.py
from sqlalchemy.orm import Session
from app.db.base import Base
from app.db.session import engine


def init_db(db: Session) -> None:
    """
    Initialize database with initial data if needed.
    For Phase 1, this is just a placeholder.
    """
    pass


def create_tables():
    """Create all tables in the database"""
    Base.metadata.create_all(bind=engine)


if __name__ == "__main__":
    create_tables()
    print("Database tables created successfully!")
