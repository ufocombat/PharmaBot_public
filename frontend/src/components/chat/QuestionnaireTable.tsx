// src/components/chat/QuestionnaireTable.tsx
'use client';

import { useState, useEffect } from 'react';
import QuestionRow from './QuestionRow';
import { QuestionnaireQuestion } from '@/types/chat';

export interface QuestionnaireAnswer {
  questionIndex: number;
  answer: string;
  isLoading: boolean;
}

interface QuestionnaireTableProps {
  questionnaireName: string;
  questions: Array<QuestionnaireQuestion>;
  answers: Record<number, string>;
  currentQuestionIndex: number;
  isCompleted: boolean;
  onExport?: () => void;
  onExportToGoogleSheets?: () => void;
  isExportingToSheets?: boolean;
  onRunOtk?: () => void;
  isRunningOtk?: boolean;
}

export default function QuestionnaireTable({
  questionnaireName,
  questions,
  answers,
  currentQuestionIndex,
  isCompleted,
  onExport,
  onExportToGoogleSheets,
  isExportingToSheets,
  onRunOtk,
  isRunningOtk
}: QuestionnaireTableProps) {
  const [visibleRows, setVisibleRows] = useState<number>(0);

  // Animate rows appearance
  useEffect(() => {
    if (questions.length > 0) {
      questions.forEach((_, index) => {
        setTimeout(() => {
          setVisibleRows(prev => Math.max(prev, index + 1));
        }, index * 100);
      });
    }
  }, [questions]);

  const completedCount = answers ? Object.keys(answers).length : 0;

  return (
    <div className="questionnaire-container my-4 mx-auto max-w-4xl shadow-xl rounded-xl overflow-hidden">
      {/* Header */}
      <div className="questionnaire-header text-center px-4 py-3 bg-gradient-to-r from-green-700 to-green-800">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">
            Анкета: {questionnaireName}
          </h2>
          {currentQuestionIndex >= 0 && !isCompleted && (
            <div className="text-sm text-green-200">
              {completedCount} / {questions.length}
            </div>
          )}
        </div>
        {currentQuestionIndex >= 0 && !isCompleted && (
          <div className="w-full bg-green-900 rounded-full h-1.5 overflow-hidden mt-2">
            <div
              className="h-full bg-green-300 transition-all duration-500 ease-out"
              style={{ width: `${(completedCount / questions.length) * 100}%` }}
            />
          </div>
        )}
      </div>

      {/* Table */}
      <div className="table-container bg-white">
        <table className="questionnaire-table w-full border-collapse">
          <tbody>
            {questions.map((question, index) => (
              <QuestionRow
                key={question.id}
                number={index + 1}
                question={question.title}
                answer={answers ? answers[index] : undefined}
                isLoading={currentQuestionIndex === index}
                isCompleted={answers ? answers[index] !== undefined : false}
                isVisible={index < visibleRows}
                isAddedFromChat={question.addedFromChat}
              />
            ))}
          </tbody>
        </table>
      </div>

      {/* Completion section */}
      {isCompleted && (
        <div className="completion-section mt-4 p-4 bg-green-50 rounded-lg border-2 border-green-200">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <div className="text-lg font-semibold text-green-900">
                  Анкета успешно обработана
                </div>
                <div className="text-sm text-green-700">
                  Все {questions.length} вопросов получили ответы
                </div>
              </div>
            </div>
            {(onExport || onExportToGoogleSheets || onRunOtk) && (
              <div className="export-section flex justify-center gap-3">
                {onExport && (
                  <button
                    onClick={onExport}
                    className="export-json-button flex items-center gap-2 px-5 py-3 bg-green-700 hover:bg-green-800 text-white rounded-lg font-semibold text-sm transition-all duration-200 shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0"
                  >
                    <span className="text-base">📥</span>
                    Скачать JSON
                  </button>
                )}
                {onExportToGoogleSheets && (
                  <button
                    onClick={onExportToGoogleSheets}
                    disabled={isExportingToSheets}
                    className="export-sheets-button flex items-center gap-2 px-5 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded-lg font-semibold text-sm transition-all duration-200 shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0"
                  >
                    {isExportingToSheets ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Создание...
                      </>
                    ) : (
                      <>
                        <span className="text-base">📊</span>
                        Создать документ
                      </>
                    )}
                  </button>
                )}
                {onRunOtk && (
                  <button
                    onClick={onRunOtk}
                    disabled={isRunningOtk}
                    className="otk-button flex items-center gap-2 px-5 py-3 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded-lg font-semibold text-sm transition-all duration-200 shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0"
                  >
                    {isRunningOtk ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Проверка...
                      </>
                    ) : (
                      <>
                        <span className="text-base">🔍</span>
                        Запустить ОТК
                      </>
                    )}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}