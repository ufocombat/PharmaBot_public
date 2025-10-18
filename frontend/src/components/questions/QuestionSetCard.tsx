// src/components/questions/QuestionSetCard.tsx
import { QuestionSet } from '@/types/question';

interface QuestionSetCardProps {
  questionSet: QuestionSet;
  onSelect?: (id: string) => void;
}

export default function QuestionSetCard({ questionSet, onSelect }: QuestionSetCardProps) {
  return (
    <div
      className="p-4 border border-gray-700 bg-gray-800 rounded-lg hover:border-gray-600 cursor-pointer transition-colors"
      onClick={() => onSelect?.(questionSet.id)}
    >
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-white">{questionSet.title}</h3>
          <p className="text-sm text-gray-400 mt-1">
            {questionSet.questionsCount} {questionSet.questionsCount === 1 ? 'вопрос' : 'вопросов'}
          </p>
          {questionSet.description && (
            <p className="text-xs text-gray-500 mt-1 line-clamp-2">
              {questionSet.description}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
