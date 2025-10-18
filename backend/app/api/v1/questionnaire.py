# app/api/v1/questionnaire.py
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Dict, Optional
import logging
import time
from app.api.deps import get_db
from app.crud import question_set as crud_question_set
from app.crud import question as crud_question
from app.crud import chat as chat_crud
from app.crud import system_settings as settings_crud
from app.models.document import Document
from app.services.rag_service import RAGService
from app.services.llm_service import LLMService
from app.core.config import settings
from pydantic import BaseModel

# Configure logging
logger = logging.getLogger(__name__)

router = APIRouter()


class QuestionnaireProcessRequest(BaseModel):
    chat_id: str
    question_set_id: str


class QuestionAnswerResponse(BaseModel):
    question_index: int
    question_id: str
    question_title: str
    question_prompt: str
    answer: str


class QuestionnaireProcessResponse(BaseModel):
    question_set_id: str
    question_set_title: str
    total_questions: int
    answers: List[QuestionAnswerResponse]


@router.post("/process", response_model=QuestionnaireProcessResponse)
def process_questionnaire(
    request: QuestionnaireProcessRequest,
    db: Session = Depends(get_db)
):
    """
    Process a questionnaire by answering all questions sequentially using RAG + LLM

    This endpoint:
    1. Loads the question set with all questions
    2. Gets the document associated with the chat
    3. For each question, performs RAG search and generates answer
    4. Returns all answers in order
    """
    # Verify chat exists and has a document
    chat = chat_crud.get_chat(db, request.chat_id)
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")

    if not chat.document_id:
        raise HTTPException(
            status_code=400,
            detail="Chat has no associated document. Please upload a document first."
        )

    # Get document
    document = db.query(Document).filter(Document.id == chat.document_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    # Check if document is indexed
    if document.index_status != "indexed" or not document.index_path:
        raise HTTPException(
            status_code=400,
            detail="Document is not indexed yet. Please wait for indexing to complete."
        )

    # Get question set with questions
    question_set = crud_question_set.get_question_set(db, request.question_set_id)
    if not question_set:
        raise HTTPException(status_code=404, detail="Question set not found")

    # Get all questions sorted by order
    questions = sorted(question_set.question_items, key=lambda q: q.order)

    if not questions:
        raise HTTPException(
            status_code=400,
            detail="Question set has no questions"
        )

    # Get custom system prompt from database
    system_prompt = settings_crud.get_system_prompt(db)

    # Initialize RAG and LLM services
    try:
        rag_service = RAGService(openai_api_key=settings.OPENAI_API_KEY)
        llm_service = LLMService(openai_api_key=settings.OPENAI_API_KEY)
    except ValueError as e:
        raise HTTPException(
            status_code=500,
            detail=f"Configuration error: {str(e)}"
        )

    # Process each question
    answers: List[QuestionAnswerResponse] = []

    logger.info("\n" + "📋" * 40)
    logger.info("🚀 НАЧАЛО ОБРАБОТКИ АНКЕТЫ")
    logger.info("📋" * 40)
    logger.info(f"Анкета: {question_set.title}")
    logger.info(f"Количество вопросов: {len(questions)}")
    logger.info(f"Документ: {document.name} (ID: {document.id})")
    logger.info(f"Chat ID: {request.chat_id}")
    logger.info("📋" * 40 + "\n")

    total_start_time = time.time()
    total_chunks_used = 0
    total_tokens = 0

    for index, question in enumerate(questions):
        question_start_time = time.time()

        try:
            logger.info("\n" + "=" * 80)
            logger.info(f"❓ ВОПРОС {index + 1}/{len(questions)}")
            logger.info("=" * 80)
            logger.info(f"ID: {question.id}")
            logger.info(f"Заголовок: {question.title}")
            logger.info(f"Промпт: {question.prompt[:200]}{'...' if len(question.prompt) > 200 else ''}")
            logger.info("=" * 80)

            # Combine title and prompt for better context
            full_question = f"{question.title}\n\n{question.prompt}"

            # Get relevant chunks using RAG with custom system prompt
            rag_data = rag_service.prepare_rag_request(
                index_path=document.index_path,
                question=full_question,
                k=6,  # Number of chunks to retrieve
                system_prompt_template=system_prompt  # Use custom prompt from DB
            )

            # Track chunks used
            total_chunks_used += rag_data['chunk_count']

            # Generate answer using LLM with RAG context
            answer_content = llm_service.generate_response(rag_data['prompt'])

            question_time = time.time() - question_start_time

            logger.info("\n" + "─" * 80)
            logger.info(f"✅ ВОПРОС {index + 1} ОБРАБОТАН")
            logger.info(f"⏱️  Время обработки: {question_time:.2f} сек")
            logger.info(f"📊 Использовано чанков: {rag_data['chunk_count']}")
            logger.info(f"💬 Длина ответа: {len(answer_content)} символов")
            logger.info(f"Превью ответа: {answer_content[:150]}{'...' if len(answer_content) > 150 else ''}")
            logger.info("─" * 80 + "\n")

            # Add to answers list
            answers.append(QuestionAnswerResponse(
                question_index=index,
                question_id=question.id,
                question_title=question.title,
                question_prompt=question.prompt,
                answer=answer_content
            ))

        except Exception as e:
            question_time = time.time() - question_start_time

            logger.error(f"\n❌ ОШИБКА ПРИ ОБРАБОТКЕ ВОПРОСА {index + 1}")
            logger.error(f"⏱️  Время до ошибки: {question_time:.2f} сек")
            logger.error(f"Ошибка: {str(e)}")
            logger.error("─" * 80 + "\n")

            # If a question fails, return error message as answer
            answers.append(QuestionAnswerResponse(
                question_index=index,
                question_id=question.id,
                question_title=question.title,
                question_prompt=question.prompt,
                answer=f"Ошибка при обработке: {str(e)}"
            ))

    total_time = time.time() - total_start_time
    avg_time_per_question = total_time / len(questions) if questions else 0

    logger.info("\n" + "📋" * 40)
    logger.info("✅ ОБРАБОТКА АНКЕТЫ ЗАВЕРШЕНА")
    logger.info("📋" * 40)
    logger.info(f"⏱️  Общее время: {total_time:.2f} сек")
    logger.info(f"⏱️  Среднее время на вопрос: {avg_time_per_question:.2f} сек")
    logger.info(f"📊 Всего вопросов обработано: {len(answers)}")
    logger.info(f"📊 Всего использовано чанков: {total_chunks_used}")
    logger.info(f"📊 Среднее чанков на вопрос: {total_chunks_used / len(questions):.1f}")
    logger.info("📋" * 40 + "\n")

    return QuestionnaireProcessResponse(
        question_set_id=question_set.id,
        question_set_title=question_set.title,
        total_questions=len(questions),
        answers=answers
    )


class StreamQuestionAnswerResponse(BaseModel):
    event: str  # "question_start", "answer_chunk", "answer_complete", "questionnaire_complete"
    question_index: int
    question_id: str | None = None
    question_title: str | None = None
    answer_chunk: str | None = None
    answer_complete: str | None = None


@router.post("/process-stream")
async def process_questionnaire_stream(
    request: QuestionnaireProcessRequest,
    db: Session = Depends(get_db)
):
    """
    Process questionnaire with streaming responses (future enhancement)

    This allows real-time updates as each question is processed.
    For now, we'll use the non-streaming version.
    """
    raise HTTPException(
        status_code=501,
        detail="Streaming not yet implemented. Use /process endpoint instead."
    )


# ============================================================================
# API для добавления дополнительных вопросов в анкету
# ============================================================================

class AddQuestionRequest(BaseModel):
    """Request model for adding a question to a questionnaire"""
    chat_id: str
    question_text: str
    answer_text: str
    user_question_id: Optional[str] = None
    timestamp: Optional[str] = None


class QuestionItem(BaseModel):
    """Single question in the questionnaire"""
    id: str
    title: str
    prompt: str
    addedFromChat: Optional[bool] = None
    chatTimestamp: Optional[str] = None


class QuestionnaireInfo(BaseModel):
    """Questionnaire metadata"""
    questionSetId: str
    questionnaireName: str
    completedAt: str
    total_questions: int


class AddQuestionResponse(BaseModel):
    """Response after adding a question"""
    success: bool
    message: str
    data: Dict


@router.post("/add-question", response_model=AddQuestionResponse)
def add_question_to_questionnaire(
    request: AddQuestionRequest,
    db: Session = Depends(get_db)
):
    """
    Add a new question to an existing completed questionnaire

    This endpoint:
    1. Finds the latest completed questionnaire in the chat
    2. Adds the new question to the questionnaire_data JSON
    3. Updates the message with the modified data
    4. Returns the updated questionnaire structure

    Args:
        request: Contains chat_id, question_text, answer_text
        db: Database session

    Returns:
        Success response with updated questionnaire data

    Raises:
        404: If chat or questionnaire not found
        400: If validation fails
        500: If database operation fails
    """
    from app.models.message import Message, MessageRole
    from datetime import datetime
    import uuid

    # Validate input
    if not request.question_text or len(request.question_text.strip()) < 5:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "INVALID_QUESTION_TEXT",
                "message": "Текст вопроса должен содержать минимум 5 символов"
            }
        )

    if len(request.question_text) > 500:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "INVALID_QUESTION_TEXT",
                "message": "Текст вопроса не должен превышать 500 символов"
            }
        )

    if not request.answer_text or len(request.answer_text.strip()) < 1:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "INVALID_ANSWER_TEXT",
                "message": "Текст ответа должен содержать минимум 1 символ"
            }
        )

    if len(request.answer_text) > 2000:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "INVALID_ANSWER_TEXT",
                "message": "Текст ответа не должен превышать 2000 символов"
            }
        )

    # Find chat
    chat = chat_crud.get_chat(db, request.chat_id)
    if not chat:
        raise HTTPException(
            status_code=404,
            detail={
                "error": "CHAT_NOT_FOUND",
                "message": "Чат не найден"
            }
        )

    # Find all messages with questionnaire data
    messages_with_questionnaires = db.query(Message).filter(
        Message.chat_id == request.chat_id,
        Message.role == MessageRole.ASSISTANT,
        Message.questionnaire_data.isnot(None)
    ).order_by(Message.created_at.desc()).all()

    # Find the first message with type='questionnaire'
    questionnaire_message = None
    for msg in messages_with_questionnaires:
        if msg.questionnaire_data and msg.questionnaire_data.get('type') == 'questionnaire':
            questionnaire_message = msg
            break

    if not questionnaire_message:
        raise HTTPException(
            status_code=404,
            detail={
                "error": "QUESTIONNAIRE_NOT_FOUND",
                "message": "Активная анкета не найдена для данного чата"
            }
        )

    # Get questionnaire data - IMPORTANT: make a deep copy for JSON field to trigger SQLAlchemy change detection
    import copy
    questionnaire_data = copy.deepcopy(questionnaire_message.questionnaire_data) if questionnaire_message.questionnaire_data else None

    if not questionnaire_data or 'questions' not in questionnaire_data:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "INVALID_QUESTIONNAIRE_DATA",
                "message": "Некорректная структура данных анкеты"
            }
        )

    # Generate unique question ID
    question_id = request.user_question_id or f"chat-q-{int(datetime.utcnow().timestamp() * 1000)}"
    timestamp = request.timestamp or datetime.utcnow().isoformat() + 'Z'

    # Create new question object
    new_question = {
        "id": question_id,
        "title": request.question_text,
        "prompt": request.question_text,
        "addedFromChat": True,
        "chatTimestamp": timestamp
    }

    # Get current question count
    current_questions = questionnaire_data.get('questions', [])
    next_question_number = len(current_questions)

    # Add question to questions array
    questionnaire_data['questions'].append(new_question)

    # Add answer to answers dictionary (using index as key)
    if 'answers' not in questionnaire_data:
        questionnaire_data['answers'] = {}

    questionnaire_data['answers'][str(next_question_number)] = request.answer_text

    # Update message with modified questionnaire data
    # IMPORTANT: For JSON fields, we need to reassign the entire object to trigger SQLAlchemy change detection
    questionnaire_message.questionnaire_data = questionnaire_data
    questionnaire_message.updated_at = datetime.utcnow()

    # Mark the field as modified explicitly
    from sqlalchemy.orm.attributes import flag_modified
    flag_modified(questionnaire_message, "questionnaire_data")

    try:
        db.commit()
        db.refresh(questionnaire_message)
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail={
                "error": "DATABASE_ERROR",
                "message": f"Ошибка при сохранении данных: {str(e)}"
            }
        )

    # Prepare response with updated questionnaire
    updated_questions = []
    answers_dict = questionnaire_data.get('answers', {})

    for idx, q in enumerate(questionnaire_data['questions']):
        question_item = {
            "id": q.get('id'),
            "question_number": idx + 1,
            "question_text": q.get('title', ''),
            "answer_text": answers_dict.get(str(idx), ''),
            "source": "chat" if q.get('addedFromChat') else "questionnaire",
            "added_from_chat": q.get('addedFromChat', False)
        }
        if q.get('chatTimestamp'):
            question_item["created_at"] = q['chatTimestamp']

        updated_questions.append(question_item)

    return AddQuestionResponse(
        success=True,
        message="Вопрос успешно добавлен в анкету",
        data={
            "message_id": questionnaire_message.id,
            "questionnaire_name": questionnaire_data.get('questionnaireName', 'Unknown'),
            "question_number": next_question_number + 1,
            "question_id": question_id,
            "total_questions": len(questionnaire_data['questions']),
            "updated_questionnaire": {
                "id": questionnaire_message.id,
                "name": questionnaire_data.get('questionnaireName', ''),
                "type": questionnaire_data.get('type', 'questionnaire'),
                "total_questions": len(questionnaire_data['questions']),
                "questions": updated_questions
            }
        }
    )
