// src/components/chat/QuestionRow.tsx
'use client';

import { useEffect, useState } from 'react';

interface QuestionRowProps {
  number: number;
  question: string;
  answer?: string;
  isLoading: boolean;
  isCompleted: boolean;
  isVisible: boolean;
  isAddedFromChat?: boolean; // Вопрос добавлен из чата
}

export default function QuestionRow({
  number,
  question,
  answer,
  isLoading,
  isCompleted,
  isVisible,
  isAddedFromChat = false,
}: QuestionRowProps) {
  const [showAnswer, setShowAnswer] = useState(false);

  // Animate answer appearance
  useEffect(() => {
    if (answer && !isLoading) {
      setTimeout(() => setShowAnswer(true), 100);
    } else {
      setShowAnswer(false);
    }
  }, [answer, isLoading]);

  return (
    <tr
      className={`
        question-row border-b border-gray-200 transition-all duration-500
        ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'}
        ${isCompleted ? 'bg-green-50' : 'bg-white'}
        hover:bg-gray-50
      `}
    >
      {/* Number column */}
      <td className="px-3 py-3 text-center align-top">
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-green-700 text-white font-semibold text-xs">
          {number}
        </span>
      </td>

      {/* Question column */}
      <td className="px-3 py-3 align-top">
        <div className="flex items-center gap-2">
          <div className="font-medium text-gray-900 text-sm">{question}</div>
          {isAddedFromChat && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-300">
              НОВЫЙ
            </span>
          )}
        </div>
      </td>

      {/* Answer column */}
      <td className="px-3 py-3 align-top">
        <div className="min-h-[28px] flex items-center">
          {isLoading ? (
            <div className="loading-container flex items-center gap-2 text-gray-600">
              <span className="loading-spinner inline-block text-lg animate-spin">
                ⚙️
              </span>
              <span className="text-xs font-medium animate-pulse">
                Обработка...
              </span>
            </div>
          ) : answer ? (
            <div
              className={`
                answer-text text-green-800 font-medium text-sm transition-all duration-500
                ${showAnswer ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-4'}
              `}
            >
              {answer}
            </div>
          ) : (
            <div className="pending-text text-gray-400 italic text-xs">
              Ожидание...
            </div>
          )}
        </div>
      </td>
    </tr>
  );
}