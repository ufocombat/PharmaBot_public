"""
OTK (Quality Control) Pydantic schemas
"""
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from enum import Enum


class OtkStatusEnum(str, Enum):
    """Status of OTK check"""
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    ERROR = "error"
    CANCELLED = "cancelled"


class OtkVerdictEnum(str, Enum):
    """Verdict of answer verification"""
    OK = "OK"
    ERROR = "ERROR"
    NOT_CHECKED = "NOT_CHECKED"


# Request schemas
class OtkRunRequest(BaseModel):
    """Request to start OTK check"""
    questionSetId: Optional[str] = None
    model: str = Field(default="claude-sonnet-4-20250514", description="Claude model to use")


class OtkCancelRequest(BaseModel):
    """Request to cancel OTK check"""
    reason: Optional[str] = "Cancelled by user"


# Response schemas
class OtkRunResponse(BaseModel):
    """Response after starting OTK check"""
    checkId: str
    documentId: str
    status: str
    message: str
    totalQuestions: int
    estimatedTime: float  # seconds

    class Config:
        from_attributes = True


class OtkStatusResponse(BaseModel):
    """Response with current OTK check status"""
    checkId: str
    documentId: str
    status: OtkStatusEnum
    totalQuestions: int
    processedQuestions: int
    currentQuestion: Optional[str] = None
    percentComplete: float
    okCount: int
    errorCount: int
    notCheckedCount: int
    startedAt: datetime
    elapsedTime: float  # seconds
    estimatedTimeRemaining: Optional[float] = None  # seconds
    avgTimePerQuestion: Optional[float] = None  # seconds
    errorMessage: Optional[str] = None

    class Config:
        from_attributes = True


class OtkResultDetail(BaseModel):
    """Detailed result for a single question"""
    id: str
    questionId: Optional[str]
    questionIndex: int
    questionText: str
    originalAnswer: str
    verdict: OtkVerdictEnum
    rawVerdict: Optional[str]
    correctedAnswer: Optional[str]
    processingTime: Optional[float]
    checkedAt: datetime

    class Config:
        from_attributes = True


class OtkReportResponse(BaseModel):
    """Full OTK check report"""
    checkId: str
    documentId: str
    documentName: str
    status: OtkStatusEnum
    startedAt: datetime
    completedAt: Optional[datetime]
    totalQuestions: int
    processedQuestions: int
    okCount: int
    errorCount: int
    notCheckedCount: int
    accuracyRate: float  # percentage
    totalProcessingTime: Optional[float]  # seconds
    avgTimePerQuestion: Optional[float]  # seconds
    results: List[OtkResultDetail]
    googleSheetUpdated: bool
    googleSheetColumn: Optional[str]
    googleSheetUrl: Optional[str]
    errorMessage: Optional[str] = None

    class Config:
        from_attributes = True


class OtkHistoryItem(BaseModel):
    """Item in OTK check history"""
    checkId: str
    status: OtkStatusEnum
    startedAt: datetime
    completedAt: Optional[datetime]
    totalQuestions: int
    processedQuestions: int
    okCount: int
    errorCount: int
    notCheckedCount: int
    accuracyRate: float

    class Config:
        from_attributes = True


class OtkHistoryResponse(BaseModel):
    """Response with OTK check history"""
    documentId: str
    checks: List[OtkHistoryItem]
    total: int

    class Config:
        from_attributes = True


class OtkStatisticsResponse(BaseModel):
    """OTK statistics for a document"""
    documentId: str
    totalChecks: int
    lastCheckDate: Optional[datetime]
    totalQuestionsChecked: int
    overallAccuracy: float  # percentage
    avgCheckTime: Optional[float]  # seconds
    totalProcessingTime: float  # seconds

    class Config:
        from_attributes = True


# Direct questionnaire verification (without document)
class QuestionAnswerPair(BaseModel):
    """Question and answer pair for verification"""
    question: str
    answer: str


class VerifyQuestionnaireRequest(BaseModel):
    """Request to verify questionnaire answers directly"""
    questionnaire_name: str
    questions_and_answers: List[QuestionAnswerPair]
    model: str = Field(default="claude-sonnet-4-20250514", description="Claude model to use")
    document_id: Optional[str] = None  # Document ID to get instruction text from


class QuestionVerificationResult(BaseModel):
    """Result of a single question verification"""
    question: str
    original_answer: str
    verdict: OtkVerdictEnum
    corrected_answer: Optional[str] = None
    explanation: Optional[str] = None


class VerifyQuestionnaireResponse(BaseModel):
    """Response from questionnaire verification"""
    questionnaire_name: str
    total_questions: int
    ok_count: int
    error_count: int
    not_checked_count: int
    results: List[QuestionVerificationResult]
    processing_time: float  # seconds
