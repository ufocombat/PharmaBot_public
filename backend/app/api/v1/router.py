# app/api/v1/router.py
from fastapi import APIRouter
from app.api.v1 import health, documents, chat, questions, upload, document_upload, events, questionnaire, settings, export, otk

api_router = APIRouter()

api_router.include_router(health.router, prefix="/health", tags=["health"])
api_router.include_router(settings.router, prefix="/settings", tags=["settings"])
api_router.include_router(documents.router, prefix="/documents", tags=["documents"])
api_router.include_router(document_upload.router, prefix="/documents", tags=["document_upload"])
# Register specific /chat routes BEFORE generic chat router
api_router.include_router(upload.router, prefix="/chat", tags=["upload"])
api_router.include_router(events.router, prefix="/chat", tags=["events"])
api_router.include_router(chat.router, prefix="/chat", tags=["chat"])
api_router.include_router(questions.router, tags=["questions"])
api_router.include_router(questionnaire.router, prefix="/questionnaire", tags=["questionnaire"])
api_router.include_router(export.router, prefix="/export", tags=["export"])
api_router.include_router(otk.router, prefix="/otk", tags=["otk"])
