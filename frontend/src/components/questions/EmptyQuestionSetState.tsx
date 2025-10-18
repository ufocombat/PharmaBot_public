// src/components/questions/EmptyQuestionSetState.tsx
'use client';

import { FileQuestion } from 'lucide-react';

interface EmptyQuestionSetStateProps {
  onCreateSet: () => void;
}

export default function EmptyQuestionSetState({
  onCreateSet,
}: EmptyQuestionSetStateProps) {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center px-8">
      <div className="w-24 h-24 rounded-full bg-gray-800 flex items-center justify-center mb-6">
        <FileQuestion size={48} className="text-gray-600" />
      </div>
      <h2 className="text-2xl font-semibold text-white mb-2">
        Нет наборов вопросов
      </h2>
      <p className="text-gray-400 mb-6 max-w-md">
        Создайте первую анкету с вопросами для автоматизации работы с документами
      </p>
      <button
        onClick={onCreateSet}
        className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors"
      >
        Создать анкету
      </button>
    </div>
  );
}
