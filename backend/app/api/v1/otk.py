"""
OTK (Quality Control) API endpoints
"""
import asyncio
import logging
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, status
from sqlalchemy.orm import Session
from typing import Optional
from datetime import datetime

from app.api.deps import get_db
from app.schemas.otk import (
    OtkRunRequest,
    OtkRunResponse,
    OtkStatusResponse,
    OtkReportResponse,
    OtkCancelRequest,
    OtkHistoryResponse,
    OtkStatisticsResponse,
    OtkResultDetail,
    OtkHistoryItem,
    VerifyQuestionnaireRequest,
    VerifyQuestionnaireResponse,
    QuestionVerificationResult,
    OtkVerdictEnum
)
from app.models.otk_check import OtkCheck, OtkResult, OtkStatus, OtkVerdict
from app.models.document import Document
from app.services.otk_service import OtkService
from app.services.pdf_extractor import PDFExtractor

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("/documents/{document_id}/run-otk", response_model=OtkRunResponse)
async def run_otk_check(
    document_id: str,
    request: OtkRunRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    """
    Start OTK quality check for a document's Q&A answers

    Requirements:
    - Document must exist and be active
    - Document must have processed answers (has_processed_answers = true)
    - Document must be exported to Google Sheets
    - No other OTK check should be running for this document
    - Claude API must be configured
    """
    # Get document
    document = db.query(Document).filter(
        Document.id == document_id,
        Document.is_active == True
    ).first()

    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    # Check if document has processed answers
    if not document.has_processed_answers:
        raise HTTPException(
            status_code=400,
            detail="Document has not been processed. Please process Q&A first."
        )

    # Check if document is exported to Google Sheets
    if not document.google_sheet_id or not document.google_sheet_url:
        raise HTTPException(
            status_code=400,
            detail="Document has not been exported to Google Sheets. Please export first."
        )

    # Check if another OTK check is running
    existing_check = db.query(OtkCheck).filter(
        OtkCheck.document_id == document_id,
        OtkCheck.status.in_([OtkStatus.PENDING, OtkStatus.RUNNING])
    ).first()

    if existing_check:
        raise HTTPException(
            status_code=409,
            detail=f"OTK check already running for this document (check_id: {existing_check.id})"
        )

    # Check if OTK service is available
    otk_service = OtkService(db)
    if not otk_service.is_available():
        raise HTTPException(
            status_code=503,
            detail="OTK service not available. Please configure ANTHROPIC_API_KEY."
        )

    # Create OTK check record
    otk_check = OtkCheck(
        document_id=document_id,
        status=OtkStatus.PENDING,
        google_sheet_url=document.google_sheet_url
    )
    db.add(otk_check)
    db.commit()
    db.refresh(otk_check)

    # Get Q&A pairs from Google Sheets
    try:
        qa_pairs = otk_service.get_questions_from_google_sheet(document.google_sheet_id)
    except Exception as e:
        logger.error(f"Error fetching Q&A from Google Sheets: {e}", exc_info=True)
        otk_check.status = OtkStatus.ERROR
        otk_check.error_message = f"Failed to fetch Q&A from Google Sheets: {str(e)}"
        db.commit()
        raise HTTPException(
            status_code=500,
            detail=f"Failed to fetch Q&A from Google Sheets: {str(e)}"
        )

    if not qa_pairs:
        otk_check.status = OtkStatus.ERROR
        otk_check.error_message = "No Q&A pairs found in Google Sheets"
        db.commit()
        raise HTTPException(
            status_code=400,
            detail="No Q&A pairs found in Google Sheets"
        )

    # Extract document text
    try:
        document_text = PDFExtractor.extract_text(document.file_path)
    except Exception as e:
        logger.error(f"Error extracting text from PDF: {e}", exc_info=True)
        otk_check.status = OtkStatus.ERROR
        otk_check.error_message = f"Failed to extract text from PDF: {str(e)}"
        db.commit()
        raise HTTPException(
            status_code=500,
            detail=f"Failed to extract text from PDF: {str(e)}"
        )

    # Calculate estimated time (2 seconds per question)
    estimated_time = len(qa_pairs) * 2.0

    # Start background task
    background_tasks.add_task(
        run_otk_background_task,
        db_session=db,
        check_id=otk_check.id,
        document_id=document_id,
        qa_pairs=qa_pairs,
        document_text=document_text,
        google_sheet_id=document.google_sheet_id,
        model=request.model
    )

    return OtkRunResponse(
        checkId=otk_check.id,
        documentId=document_id,
        status="started",
        message="OTK check started successfully",
        totalQuestions=len(qa_pairs),
        estimatedTime=estimated_time
    )


def run_otk_background_task(
    db_session: Session,
    check_id: str,
    document_id: str,
    qa_pairs: list,
    document_text: str,
    google_sheet_id: str,
    model: str
):
    """Background task wrapper for async OTK check"""
    # Create new event loop for background task
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)

    try:
        otk_service = OtkService(db_session)
        loop.run_until_complete(
            otk_service.run_otk_check(
                check_id=check_id,
                document_id=document_id,
                questions_and_answers=qa_pairs,
                document_text=document_text,
                google_sheet_id=google_sheet_id,
                model=model
            )
        )
    finally:
        loop.close()


@router.get("/documents/{document_id}/otk-status", response_model=OtkStatusResponse)
def get_otk_status(document_id: str, db: Session = Depends(get_db)):
    """
    Get current status of OTK check for a document

    Returns the most recent OTK check status
    """
    # Get the most recent check
    otk_check = db.query(OtkCheck).filter(
        OtkCheck.document_id == document_id
    ).order_by(OtkCheck.started_at.desc()).first()

    if not otk_check:
        raise HTTPException(status_code=404, detail="No OTK check found for this document")

    # Calculate progress
    percent_complete = 0.0
    if otk_check.total_questions > 0:
        percent_complete = (otk_check.processed_questions / otk_check.total_questions) * 100

    # Calculate elapsed time
    elapsed_time = 0.0
    if otk_check.started_at:
        if otk_check.completed_at:
            elapsed_time = (otk_check.completed_at - otk_check.started_at).total_seconds()
        else:
            elapsed_time = (datetime.utcnow() - otk_check.started_at).total_seconds()

    # Estimate remaining time
    estimated_remaining = None
    if otk_check.status == OtkStatus.RUNNING and otk_check.avg_time_per_question:
        remaining_questions = otk_check.total_questions - otk_check.processed_questions
        estimated_remaining = remaining_questions * otk_check.avg_time_per_question
    elif otk_check.status == OtkStatus.RUNNING and otk_check.processed_questions > 0:
        # Estimate based on current progress
        avg_time = elapsed_time / otk_check.processed_questions
        remaining_questions = otk_check.total_questions - otk_check.processed_questions
        estimated_remaining = remaining_questions * avg_time

    return OtkStatusResponse(
        checkId=otk_check.id,
        documentId=document_id,
        status=otk_check.status,
        totalQuestions=otk_check.total_questions,
        processedQuestions=otk_check.processed_questions,
        currentQuestion=otk_check.current_question,
        percentComplete=round(percent_complete, 1),
        okCount=otk_check.ok_count,
        errorCount=otk_check.error_count,
        notCheckedCount=otk_check.not_checked_count,
        startedAt=otk_check.started_at,
        elapsedTime=round(elapsed_time, 1),
        estimatedTimeRemaining=round(estimated_remaining, 1) if estimated_remaining else None,
        avgTimePerQuestion=round(otk_check.avg_time_per_question, 2) if otk_check.avg_time_per_question else None,
        errorMessage=otk_check.error_message
    )


@router.get("/documents/{document_id}/otk-report", response_model=OtkReportResponse)
def get_otk_report(
    document_id: str,
    check_id: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """
    Get full OTK check report with all results

    Args:
        document_id: Document ID
        check_id: Optional specific check ID. If not provided, returns most recent check.
    """
    # Get document
    document = db.query(Document).filter(Document.id == document_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    # Get OTK check
    if check_id:
        otk_check = db.query(OtkCheck).filter(
            OtkCheck.id == check_id,
            OtkCheck.document_id == document_id
        ).first()
    else:
        otk_check = db.query(OtkCheck).filter(
            OtkCheck.document_id == document_id
        ).order_by(OtkCheck.started_at.desc()).first()

    if not otk_check:
        raise HTTPException(status_code=404, detail="No OTK check found")

    # Get all results
    results = db.query(OtkResult).filter(
        OtkResult.check_id == otk_check.id
    ).order_by(OtkResult.question_index).all()

    # Calculate accuracy rate
    accuracy_rate = 0.0
    if otk_check.total_questions > 0:
        accuracy_rate = (otk_check.ok_count / otk_check.total_questions) * 100

    # Convert results to response format
    result_details = [
        OtkResultDetail(
            id=r.id,
            questionId=r.question_id,
            questionIndex=r.question_index,
            questionText=r.question_text,
            originalAnswer=r.original_answer,
            verdict=r.verdict,
            rawVerdict=r.raw_verdict,
            correctedAnswer=r.corrected_answer,
            processingTime=r.processing_time,
            checkedAt=r.checked_at
        )
        for r in results
    ]

    return OtkReportResponse(
        checkId=otk_check.id,
        documentId=document_id,
        documentName=document.name,
        status=otk_check.status,
        startedAt=otk_check.started_at,
        completedAt=otk_check.completed_at,
        totalQuestions=otk_check.total_questions,
        processedQuestions=otk_check.processed_questions,
        okCount=otk_check.ok_count,
        errorCount=otk_check.error_count,
        notCheckedCount=otk_check.not_checked_count,
        accuracyRate=round(accuracy_rate, 2),
        totalProcessingTime=otk_check.total_processing_time,
        avgTimePerQuestion=otk_check.avg_time_per_question,
        results=result_details,
        googleSheetUpdated=otk_check.google_sheet_updated,
        googleSheetColumn=otk_check.google_sheet_column,
        googleSheetUrl=otk_check.google_sheet_url,
        errorMessage=otk_check.error_message
    )


@router.post("/documents/{document_id}/cancel-otk")
def cancel_otk_check(
    document_id: str,
    request: OtkCancelRequest,
    db: Session = Depends(get_db)
):
    """
    Cancel running OTK check

    Note: This sets the status to CANCELLED but doesn't stop the background task immediately.
    The background task will check the status and stop processing new questions.
    """
    # Get running check
    otk_check = db.query(OtkCheck).filter(
        OtkCheck.document_id == document_id,
        OtkCheck.status.in_([OtkStatus.PENDING, OtkStatus.RUNNING])
    ).first()

    if not otk_check:
        raise HTTPException(status_code=404, detail="No running OTK check found")

    # Update status
    otk_check.status = OtkStatus.CANCELLED
    otk_check.error_message = request.reason
    otk_check.completed_at = datetime.utcnow()
    db.commit()

    return {
        "success": True,
        "message": "OTK check cancelled",
        "checkId": otk_check.id
    }


@router.get("/documents/{document_id}/otk-history", response_model=OtkHistoryResponse)
def get_otk_history(
    document_id: str,
    limit: int = 10,
    offset: int = 0,
    db: Session = Depends(get_db)
):
    """
    Get history of OTK checks for a document
    """
    # Get total count
    total = db.query(OtkCheck).filter(OtkCheck.document_id == document_id).count()

    # Get checks
    checks = db.query(OtkCheck).filter(
        OtkCheck.document_id == document_id
    ).order_by(OtkCheck.started_at.desc()).offset(offset).limit(limit).all()

    # Convert to response format
    history_items = []
    for check in checks:
        accuracy_rate = 0.0
        if check.total_questions > 0:
            accuracy_rate = (check.ok_count / check.total_questions) * 100

        history_items.append(
            OtkHistoryItem(
                checkId=check.id,
                status=check.status,
                startedAt=check.started_at,
                completedAt=check.completed_at,
                totalQuestions=check.total_questions,
                processedQuestions=check.processed_questions,
                okCount=check.ok_count,
                errorCount=check.error_count,
                notCheckedCount=check.not_checked_count,
                accuracyRate=round(accuracy_rate, 2)
            )
        )

    return OtkHistoryResponse(
        documentId=document_id,
        checks=history_items,
        total=total
    )


@router.get("/documents/{document_id}/otk-statistics", response_model=OtkStatisticsResponse)
def get_otk_statistics(document_id: str, db: Session = Depends(get_db)):
    """
    Get aggregated OTK statistics for a document
    """
    # Get all completed checks
    checks = db.query(OtkCheck).filter(
        OtkCheck.document_id == document_id,
        OtkCheck.status == OtkStatus.COMPLETED
    ).all()

    if not checks:
        return OtkStatisticsResponse(
            documentId=document_id,
            totalChecks=0,
            lastCheckDate=None,
            totalQuestionsChecked=0,
            overallAccuracy=0.0,
            avgCheckTime=None,
            totalProcessingTime=0.0
        )

    # Calculate statistics
    total_checks = len(checks)
    last_check_date = max(c.completed_at for c in checks if c.completed_at)
    total_questions_checked = sum(c.total_questions for c in checks)
    total_ok = sum(c.ok_count for c in checks)
    overall_accuracy = (total_ok / total_questions_checked * 100) if total_questions_checked > 0 else 0.0
    total_processing_time = sum(c.total_processing_time or 0 for c in checks)
    avg_check_time = total_processing_time / total_checks if total_checks > 0 else None

    return OtkStatisticsResponse(
        documentId=document_id,
        totalChecks=total_checks,
        lastCheckDate=last_check_date,
        totalQuestionsChecked=total_questions_checked,
        overallAccuracy=round(overall_accuracy, 2),
        avgCheckTime=round(avg_check_time, 2) if avg_check_time else None,
        totalProcessingTime=round(total_processing_time, 2)
    )

def run_questionnaire_otk_background(
    check_id: str,
    questions_and_answers: list,
    model: str,
    document_id: str = None
):
    """
    Background task for questionnaire OTK verification

    Args:
        check_id: ID of the OTK check
        questions_and_answers: List of (question, answer) tuples
        model: Claude model to use
        document_id: Optional document ID to get instruction text from
    """
    from app.core.config import settings
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    import time

    # Create new DB session for background task
    engine = create_engine(settings.DATABASE_URL)
    SessionLocal = sessionmaker(bind=engine)
    db = SessionLocal()

    try:
        # Get check
        check = db.query(OtkCheck).filter(OtkCheck.id == check_id).first()
        if not check:
            logger.error(f"Check {check_id} not found")
            return

        # Update status to running
        check.status = OtkStatus.RUNNING
        check.started_at = datetime.utcnow()
        db.commit()

        # Initialize OTK service
        otk_service = OtkService(db)

        # Get document text if document_id is provided
        document_text = ""
        if document_id:
            from app.models.document import Document
            from app.services.pdf_extractor import PDFExtractor

            document = db.query(Document).filter(Document.id == document_id).first()
            if document and document.file_path:
                try:
                    # Extract text from PDF
                    document_text = PDFExtractor.extract_text(document.file_path)
                    logger.info(f"Loaded document text from {document.file_path} ({len(document_text)} characters)")
                except Exception as e:
                    logger.error(f"Error extracting text from PDF: {e}")
                    # Continue without document text instead of failing
                    document_text = ""
            else:
                logger.warning(f"Document {document_id} not found or has no file_path")

        # Process each question
        for index, (question, answer) in enumerate(questions_and_answers):
            try:
                check.current_question = question
                check.processed_questions = index
                db.commit()

                logger.info(f"Verifying question {index + 1}/{len(questions_and_answers)}: {question}")

                # Verify answer (with document context if available)
                start_time = time.time()
                verdict, corrected_answer, explanation = asyncio.run(
                    otk_service.verify_answer(
                        question=question,
                        answer=answer,
                        document_text=document_text,  # Use document text if loaded
                        model=model
                    )
                )
                processing_time = time.time() - start_time

                # Create result
                result = OtkResult(
                    check_id=check_id,
                    question_id=None,  # No question_id for chat questionnaires
                    question_index=index,
                    question_text=question,
                    original_answer=answer,
                    verdict=verdict,
                    raw_verdict=explanation or "",
                    corrected_answer=corrected_answer,
                    claude_model=model,
                    processing_time=processing_time,
                    checked_at=datetime.utcnow()
                )
                db.add(result)

                # Update counts
                if verdict == OtkVerdict.OK:
                    check.ok_count += 1
                elif verdict == OtkVerdict.ERROR:
                    check.error_count += 1
                else:
                    check.not_checked_count += 1

                check.processed_questions = index + 1
                db.commit()

                # Rate limiting
                time.sleep(0.5)

            except Exception as e:
                logger.error(f"Error verifying question '{question}': {e}")
                check.not_checked_count += 1
                check.processed_questions = index + 1
                db.commit()

        # Mark as completed
        check.status = OtkStatus.COMPLETED
        check.completed_at = datetime.utcnow()
        check.total_processing_time = (check.completed_at - check.started_at).total_seconds()
        db.commit()

        logger.info(f"Questionnaire OTK check {check_id} completed successfully")

    except Exception as e:
        logger.error(f"Error in questionnaire OTK background task: {e}", exc_info=True)
        if check:
            check.status = OtkStatus.ERROR
            check.error_message = str(e)
            db.commit()
    finally:
        db.close()


@router.post("/verify-questionnaire", response_model=OtkRunResponse)
async def verify_questionnaire(
    request: VerifyQuestionnaireRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    """
    Start OTK verification for questionnaire answers directly (without document).

    This is useful for quick verification of chat-based questionnaires.
    Creates a temporary OTK check that can be tracked via check_id.
    The verification runs in background and can be monitored using the status endpoint.

    Returns check_id to track progress.
    """
    logger.info(f"Starting OTK for questionnaire: {request.questionnaire_name} ({len(request.questions_and_answers)} questions)")

    # Create OTK check record (with document_id if provided)
    check = OtkCheck(
        document_id=request.document_id,  # May be None or actual document ID
        status=OtkStatus.PENDING,
        total_questions=len(request.questions_and_answers),
        processed_questions=0
    )
    db.add(check)
    db.commit()
    db.refresh(check)

    logger.info(f"Created OTK check {check.id} for questionnaire verification (document_id: {request.document_id})")

    # Start background task
    background_tasks.add_task(
        run_questionnaire_otk_background,
        check_id=check.id,
        questions_and_answers=[(qa.question, qa.answer) for qa in request.questions_and_answers],
        model=request.model,
        document_id=request.document_id  # Pass document_id to background task
    )

    # Return immediately with check_id
    return OtkRunResponse(
        checkId=check.id,
        documentId="questionnaire",  # Special marker for chat questionnaires
        status="started",
        message="Questionnaire OTK check started successfully",
        totalQuestions=len(request.questions_and_answers),
        estimatedTime=len(request.questions_and_answers) * 2.0
    )


@router.get("/checks/{check_id}/status", response_model=OtkStatusResponse)
def get_check_status_by_id(
    check_id: str,
    db: Session = Depends(get_db)
):
    """
    Get OTK check status by check_id (works for both document and questionnaire checks)
    """
    check = db.query(OtkCheck).filter(OtkCheck.id == check_id).first()
    
    if not check:
        raise HTTPException(status_code=404, detail="OTK check not found")
    
    # Calculate progress
    percent_complete = (check.processed_questions / check.total_questions * 100) if check.total_questions > 0 else 0
    
    # Calculate elapsed time
    elapsed_time = None
    if check.started_at:
        elapsed_time = (datetime.utcnow() - check.started_at).total_seconds()
    
    # Estimate remaining time
    estimated_time_remaining = None
    if check.processed_questions > 0 and elapsed_time and check.status == OtkStatus.RUNNING:
        avg_time = elapsed_time / check.processed_questions
        remaining_questions = check.total_questions - check.processed_questions
        estimated_time_remaining = avg_time * remaining_questions
    
    return OtkStatusResponse(
        checkId=check.id,
        documentId=check.document_id or "questionnaire",
        status=check.status.value,
        totalQuestions=check.total_questions,
        processedQuestions=check.processed_questions,
        currentQuestion=check.current_question,
        percentComplete=round(percent_complete, 2),
        okCount=check.ok_count,
        errorCount=check.error_count,
        notCheckedCount=check.not_checked_count,
        startedAt=check.started_at,
        elapsedTime=round(elapsed_time, 2) if elapsed_time else None,
        estimatedTimeRemaining=round(estimated_time_remaining, 2) if estimated_time_remaining else None,
        avgTimePerQuestion=check.avg_time_per_question,
        errorMessage=check.error_message
    )


@router.get("/checks/{check_id}/results")
def get_check_results(
    check_id: str,
    db: Session = Depends(get_db)
):
    """
    Get detailed results for an OTK check
    """
    check = db.query(OtkCheck).filter(OtkCheck.id == check_id).first()
    
    if not check:
        raise HTTPException(status_code=404, detail="OTK check not found")
    
    # Get all results
    results = db.query(OtkResult).filter(
        OtkResult.check_id == check_id
    ).order_by(OtkResult.question_index).all()
    
    return {
        "checkId": check_id,
        "status": check.status.value,
        "results": [
            {
                "id": r.id,
                "questionIndex": r.question_index,
                "questionText": r.question_text,
                "originalAnswer": r.original_answer,
                "verdict": r.verdict.value,
                "correctedAnswer": r.corrected_answer,
                "explanation": r.raw_verdict
            }
            for r in results
        ]
    }
