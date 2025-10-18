// src/components/otk/OtkProgressModal.tsx
'use client';

import { useEffect, useState } from 'react';
import { OtkStatusResponse, OtkReportResponse } from '@/types';

interface OtkResult {
  id: string;
  questionIndex: number;
  questionText: string;
  originalAnswer: string;
  verdict: 'OK' | 'ERROR' | 'NOT_CHECKED';
  correctedAnswer?: string;
  explanation?: string;
}

interface OtkProgressModalProps {
  documentId: string;
  checkId: string;
  documentName: string;
  isOpen: boolean;
  onClose: () => void;
  onAnswerUpdate?: (questionIndex: number, newAnswer: string) => void;
}

export default function OtkProgressModal({
  documentId,
  checkId,
  documentName,
  isOpen,
  onClose,
  onAnswerUpdate
}: OtkProgressModalProps) {
  const [status, setStatus] = useState<OtkStatusResponse | null>(null);
  const [report, setReport] = useState<OtkReportResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [detailedResults, setDetailedResults] = useState<OtkResult[]>([]);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editedAnswer, setEditedAnswer] = useState<string>('');

  useEffect(() => {
    if (!isOpen || !checkId) return;

    const pollInterval = setInterval(async () => {
      try {
        // Use new endpoint that works with check_id directly
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/otk/checks/${checkId}/status`
        );

        if (!response.ok) {
          throw new Error('Failed to fetch OTK status');
        }

        const data: OtkStatusResponse = await response.json();
        setStatus(data);

        // If completed, fetch detailed results
        if (data.status === 'completed') {
          // Fetch detailed results
          const resultsResponse = await fetch(
            `${process.env.NEXT_PUBLIC_API_URL}/api/v1/otk/checks/${checkId}/results`
          );

          if (resultsResponse.ok) {
            const resultsData = await resultsResponse.json();
            setDetailedResults(resultsData.results || []);
          }

          // Also fetch full report if we have a real document_id (not "questionnaire")
          if (documentId && documentId !== 'questionnaire') {
            const reportResponse = await fetch(
              `${process.env.NEXT_PUBLIC_API_URL}/api/v1/otk/documents/${documentId}/otk-report?check_id=${checkId}`
            );

            if (reportResponse.ok) {
              const reportData: OtkReportResponse = await reportResponse.json();
              setReport(reportData);
            }
          }

          clearInterval(pollInterval);
        }

        // If error or cancelled, stop polling
        if (data.status === 'error' || data.status === 'cancelled') {
          clearInterval(pollInterval);
        }
      } catch (err) {
        console.error('Error fetching OTK status:', err);
        setError(err instanceof Error ? err.message : 'Unknown error');
        clearInterval(pollInterval);
      }
    }, 2000); // Poll every 2 seconds

    return () => clearInterval(pollInterval);
  }, [isOpen, documentId, checkId]);

  const handleCancel = async () => {
    try {
      await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/otk/documents/${documentId}/cancel-otk`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: 'Cancelled by user' })
        }
      );
    } catch (err) {
      console.error('Error cancelling OTK:', err);
    }
  };

  const handleEdit = (result: OtkResult) => {
    setEditingIndex(result.questionIndex);
    setEditedAnswer(result.correctedAnswer || result.originalAnswer);
  };

  const handleSave = (questionIndex: number) => {
    if (onAnswerUpdate && editedAnswer) {
      onAnswerUpdate(questionIndex, editedAnswer);
    }
    setEditingIndex(null);
    setEditedAnswer('');
  };

  const handleCancelEdit = () => {
    setEditingIndex(null);
    setEditedAnswer('');
  };

  if (!isOpen) return null;

  const isRunning = status?.status === 'running' || status?.status === 'pending';
  const isCompleted = status?.status === 'completed';
  const isError = status?.status === 'error' || status?.status === 'cancelled';

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-gray-800 rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <div className="text-3xl">
            {isRunning && '⏳'}
            {isCompleted && '✅'}
            {isError && '❌'}
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">
              Отдел технического контроля (ОТК)
            </h2>
            <p className="text-sm text-gray-400">{documentName}</p>
          </div>
        </div>

        {/* Status message */}
        <div className="mb-4">
          <p className="text-white">
            {isRunning && 'Идет проверка ответов...'}
            {isCompleted && 'Проверка завершена'}
            {isError && 'Проверка отменена или произошла ошибка'}
          </p>
        </div>

        {/* Progress bar */}
        {status && (
          <div className="mb-6">
            <div className="flex justify-between text-sm text-gray-400 mb-2">
              <span>Прогресс</span>
              <span>{status.percentComplete.toFixed(1)}%</span>
            </div>
            <div className="w-full bg-gray-700 rounded-full h-3">
              <div
                className="bg-blue-600 h-3 rounded-full transition-all duration-300"
                style={{ width: `${status.percentComplete}%` }}
              />
            </div>
          </div>
        )}

        {/* Current question */}
        {status?.currentQuestion && isRunning && (
          <div className="mb-4 p-3 bg-gray-700 rounded">
            <p className="text-xs text-gray-400 mb-1">Текущий вопрос:</p>
            <p className="text-sm text-white">{status.currentQuestion}</p>
          </div>
        )}

        {/* Statistics */}
        {status && (
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="bg-green-900/30 border border-green-700 rounded-lg p-3">
              <div className="text-2xl font-bold text-green-400">
                {status.okCount}
              </div>
              <div className="text-xs text-gray-400">ОК</div>
            </div>
            <div className="bg-red-900/30 border border-red-700 rounded-lg p-3">
              <div className="text-2xl font-bold text-red-400">
                {status.errorCount}
              </div>
              <div className="text-xs text-gray-400">Ошибки</div>
            </div>
            <div className="bg-yellow-900/30 border border-yellow-700 rounded-lg p-3">
              <div className="text-2xl font-bold text-yellow-400">
                {status.notCheckedCount}
              </div>
              <div className="text-xs text-gray-400">Не проверено</div>
            </div>
          </div>
        )}

        {/* Time information */}
        {status && (
          <div className="mb-6 grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-400">Прошло времени: </span>
              <span className="text-white">
                {Math.floor(status.elapsedTime / 60)}м {Math.floor(status.elapsedTime % 60)}с
              </span>
            </div>
            {status.estimatedTimeRemaining !== null && status.estimatedTimeRemaining !== undefined && (
              <div>
                <span className="text-gray-400">Осталось: </span>
                <span className="text-white">
                  ~{Math.floor(status.estimatedTimeRemaining / 60)}м {Math.floor(status.estimatedTimeRemaining % 60)}с
                </span>
              </div>
            )}
            {status.avgTimePerQuestion && (
              <div className="col-span-2">
                <span className="text-gray-400">Среднее время на вопрос: </span>
                <span className="text-white">{status.avgTimePerQuestion.toFixed(2)}с</span>
              </div>
            )}
          </div>
        )}

        {/* Detailed Results (when completed) */}
        {detailedResults.length > 0 && isCompleted && (
          <div className="mb-6">
            <h3 className="font-semibold text-white mb-3">Детальные результаты проверки</h3>
            <div className="max-h-[400px] overflow-y-auto space-y-3">
              {detailedResults.map((result) => (
                <div
                  key={result.id}
                  className={`p-4 rounded-lg border ${
                    result.verdict === 'OK'
                      ? 'bg-green-900/20 border-green-700'
                      : result.verdict === 'ERROR'
                      ? 'bg-red-900/20 border-red-700'
                      : 'bg-yellow-900/20 border-yellow-700'
                  }`}
                >
                  {/* Question */}
                  <div className="flex items-start gap-2 mb-3">
                    <span className="text-2xl flex-shrink-0">
                      {result.verdict === 'OK' ? '✅' : result.verdict === 'ERROR' ? '❌' : '⚠️'}
                    </span>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-white mb-1">{result.questionText}</p>
                      {result.explanation && (
                        <p className="text-xs text-gray-400 italic">{result.explanation}</p>
                      )}
                    </div>
                  </div>

                  {/* Comparison grid */}
                  {result.verdict === 'ERROR' && (
                    <div className="grid grid-cols-2 gap-3 mb-3">
                      {/* Current answer */}
                      <div className="bg-red-900/30 p-3 rounded">
                        <p className="text-xs text-gray-400 mb-1">Текущий ответ:</p>
                        <p className="text-sm text-red-200">{result.originalAnswer}</p>
                      </div>

                      {/* Claude's answer */}
                      <div className="bg-green-900/30 p-3 rounded">
                        <p className="text-xs text-gray-400 mb-1">Предложение Claude:</p>
                        <p className="text-sm text-green-200">{result.correctedAnswer || 'Не указано'}</p>
                      </div>
                    </div>
                  )}

                  {/* Edit mode */}
                  {result.verdict === 'ERROR' && editingIndex === result.questionIndex && (
                    <div className="mt-3 p-3 bg-gray-700 rounded">
                      <label className="block text-xs text-gray-400 mb-2">Исправленный ответ:</label>
                      <textarea
                        value={editedAnswer}
                        onChange={(e) => setEditedAnswer(e.target.value)}
                        className="w-full px-3 py-2 bg-gray-800 text-white rounded border border-gray-600 focus:border-blue-500 focus:outline-none text-sm"
                        rows={3}
                      />
                      <div className="flex gap-2 mt-2">
                        <button
                          onClick={() => handleSave(result.questionIndex)}
                          className="px-3 py-1 bg-green-600 hover:bg-green-700 text-white rounded text-sm transition-colors"
                        >
                          💾 Сохранить
                        </button>
                        <button
                          onClick={handleCancelEdit}
                          className="px-3 py-1 bg-gray-600 hover:bg-gray-500 text-white rounded text-sm transition-colors"
                        >
                          Отмена
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Edit button */}
                  {result.verdict === 'ERROR' && editingIndex !== result.questionIndex && onAnswerUpdate && (
                    <button
                      onClick={() => handleEdit(result)}
                      className="mt-2 px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm transition-colors"
                    >
                      ✏️ Исправить
                    </button>
                  )}

                  {/* OK indicator */}
                  {result.verdict === 'OK' && (
                    <div className="mt-2 text-sm text-green-300">
                      Ответ корректен ✓
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Error message */}
        {(error || status?.errorMessage) && (
          <div className="mb-4 p-3 bg-red-900/30 border border-red-700 rounded">
            <p className="text-sm text-red-300">
              {error || status?.errorMessage}
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3 justify-end">
          {isRunning && (
            <button
              onClick={handleCancel}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded transition-colors"
            >
              Отменить
            </button>
          )}
          {report?.googleSheetUrl && (
            <a
              href={report.googleSheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded transition-colors"
            >
              Открыть в Google Sheets
            </a>
          )}
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded transition-colors"
          >
            {isCompleted ? 'Закрыть' : 'Скрыть'}
          </button>
        </div>
      </div>
    </div>
  );
}
