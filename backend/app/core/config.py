# app/core/config.py
from pydantic_settings import BaseSettings
from typing import List
import json


class Settings(BaseSettings):
    # API
    API_V1_STR: str = "/api/v1"
    PROJECT_NAME: str = "PharmaBot"

    # Database
    POSTGRES_SERVER: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_USER: str = "pbot_user"
    POSTGRES_PASSWORD: str
    POSTGRES_DB: str = "pbot"

    @property
    def DATABASE_URL(self) -> str:
        return f"postgresql+psycopg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}@{self.POSTGRES_SERVER}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"

    # CORS
    BACKEND_CORS_ORIGINS: str = '["http://localhost:3500"]'

    @property
    def CORS_ORIGINS(self) -> List[str]:
        try:
            return json.loads(self.BACKEND_CORS_ORIGINS)
        except:
            return ["http://localhost:3500"]

    # Environment
    ENVIRONMENT: str = "development"

    # API Keys (loaded from .env)
    OPENAI_API_KEY: str
    ANTHROPIC_API_KEY: str

    class Config:
        env_file = ".env"
        case_sensitive = True
        extra = "ignore"  # Allow extra fields in .env without validation errors


settings = Settings()
