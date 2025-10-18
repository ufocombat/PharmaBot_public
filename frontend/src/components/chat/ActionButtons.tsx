// src/components/chat/ActionButtons.tsx
'use client';

import { useState, useEffect } from 'react';
import { questionApi } from '@/lib/questionApi';
import { QuestionSet } from '@/types/question';

export type ActionButtonStatus = 'hidden' | 'pending' | 'ready' | 'error';

interface ActionButtonsProps {
  status: ActionButtonStatus;
  fragmentCount?: number;
  onQuestionSetClick?: (questionSetId: string, title: string) => void;
}

export default function ActionButtons({
  status,
  fragmentCount = 0,
  onQuestionSetClick
}: ActionButtonsProps) {
  const [questionSets, setQuestionSets] = useState<QuestionSet[]>([]);
  const [isLoadingQuestionSets, setIsLoadingQuestionSets] = useState(true);

  // Load question sets on mount and when status changes to ready
  useEffect(() => {
    if (status === 'ready') {
      loadQuestionSets();
    }
  }, [status]);

  const loadQuestionSets = async () => {
    try {
      setIsLoadingQuestionSets(true);
      const sets = await questionApi.listQuestionSets();
      setQuestionSets(sets);
    } catch (error) {
      console.error('Failed to load question sets:', error);
    } finally {
      setIsLoadingQuestionSets(false);
    }
  };

  // Показываем кнопки ТОЛЬКО если статус pending или ready И есть фрагменты (документ был загружен и индексируется или проиндексирован)
  if ((status !== 'pending' && status !== 'ready') || fragmentCount === 0) {
    return null;
  }

  const isDisabled = status === 'pending';

  return (
    <div
      id="chat-actions"
      className="px-4 py-3 border-t border-gray-700 bg-gray-800"
      role="region"
      aria-live="polite"
      aria-label="Действия после индексации документа"
    >
      <div className="flex gap-3 overflow-x-auto no-scrollbar">
        {isLoadingQuestionSets ? (
          <div className="text-sm text-gray-400">Загрузка наборов вопросов...</div>
        ) : questionSets.length === 0 ? (
          <div className="text-sm text-gray-400">Нет доступных наборов вопросов</div>
        ) : (
          questionSets.map((questionSet) => (
            <button
              key={questionSet.id}
              onClick={() => onQuestionSetClick?.(questionSet.id, questionSet.title)}
              disabled={isDisabled}
              aria-disabled={isDisabled}
              className={`
                px-4 py-2.5 rounded-lg font-medium text-sm whitespace-nowrap
                transition-all duration-200
                ${isDisabled
                  ? 'bg-blue-900/30 text-blue-400/50 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg hover:shadow-blue-500/50 active:scale-95'
                }
              `}
              title={isDisabled ? 'Идёт индексация...' : `Запустить анкету: ${questionSet.title}`}
            >
              {isDisabled && (
                <span className="inline-block mr-2 animate-spin">⚙️</span>
              )}
              {questionSet.title}
            </button>
          ))
        )}
      </div>

      {isDisabled && (
        <div className="mt-2 text-xs text-gray-400 animate-pulse">
          ⚙️ Идёт индексация документа...
        </div>
      )}
    </div>
  );
}