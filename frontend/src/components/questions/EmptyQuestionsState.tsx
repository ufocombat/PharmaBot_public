// src/components/questions/EmptyQuestionsState.tsx
'use client';

import { ListPlus } from 'lucide-react';

interface EmptyQuestionsStateProps {
  onAddQuestion: () => void;
}

export default function EmptyQuestionsState({
  onAddQuestion,
}: EmptyQuestionsStateProps) {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center px-8">
      <div className="w-20 h-20 rounded-full bg-gray-800 flex items-center justify-center mb-4">
        <ListPlus size={40} className="text-gray-600" />
      </div>
      <h3 className="text-xl font-semibold text-white mb-2">
        В этой анкете пока нет вопросов
      </h3>
      <p className="text-gray-400 mb-6 max-w-md">
        Добавьте первый вопрос, чтобы начать работу с этой анкетой
      </p>
      <button
        onClick={onAddQuestion}
        className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors"
      >
        Добавить вопрос
      </button>
    </div>
  );
}
