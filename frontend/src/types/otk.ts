// src/types/otk.ts

export type OtkStatus = 'pending' | 'running' | 'completed' | 'error' | 'cancelled';
export type OtkVerdict = 'OK' | 'ERROR' | 'NOT_CHECKED';

export interface OtkRunRequest {
  questionSetId?: string;
  model?: string;
}

export interface OtkRunResponse {
  checkId: string;
  documentId: string;
  status: string;
  message: string;
  totalQuestions: number;
  estimatedTime: number;
}

export interface OtkStatusResponse {
  checkId: string;
  documentId: string;
  status: OtkStatus;
  totalQuestions: number;
  processedQuestions: number;
  currentQuestion?: string;
  percentComplete: number;
  okCount: number;
  errorCount: number;
  notCheckedCount: number;
  startedAt: string;
  elapsedTime: number;
  estimatedTimeRemaining?: number;
  avgTimePerQuestion?: number;
  errorMessage?: string;
}

export interface OtkResultDetail {
  id: string;
  questionId?: string;
  questionIndex: number;
  questionText: string;
  originalAnswer: string;
  verdict: OtkVerdict;
  rawVerdict?: string;
  correctedAnswer?: string;
  processingTime?: number;
  checkedAt: string;
}

export interface OtkReportResponse {
  checkId: string;
  documentId: string;
  documentName: string;
  status: OtkStatus;
  startedAt: string;
  completedAt?: string;
  totalQuestions: number;
  processedQuestions: number;
  okCount: number;
  errorCount: number;
  notCheckedCount: number;
  accuracyRate: number;
  totalProcessingTime?: number;
  avgTimePerQuestion?: number;
  results: OtkResultDetail[];
  googleSheetUpdated: boolean;
  googleSheetColumn?: string;
  googleSheetUrl?: string;
  errorMessage?: string;
}

export interface OtkHistoryItem {
  checkId: string;
  status: OtkStatus;
  startedAt: string;
  completedAt?: string;
  totalQuestions: number;
  processedQuestions: number;
  okCount: number;
  errorCount: number;
  notCheckedCount: number;
  accuracyRate: number;
}

export interface OtkHistoryResponse {
  documentId: string;
  checks: OtkHistoryItem[];
  total: number;
}

export interface OtkStatisticsResponse {
  documentId: string;
  totalChecks: number;
  lastCheckDate?: string;
  totalQuestionsChecked: number;
  overallAccuracy: number;
  avgCheckTime?: number;
  totalProcessingTime: number;
}
