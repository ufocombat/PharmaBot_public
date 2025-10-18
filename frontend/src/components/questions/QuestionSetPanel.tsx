// src/components/questions/QuestionSetPanel.tsx
'use client';

import { QuestionSet } from '@/types/question';
import QuestionSetCard from './QuestionSetCard';
import EmptyState from '@/components/common/EmptyState';

interface QuestionSetPanelProps {
  questionSets: QuestionSet[];
  onSelect?: (id: string) => void;
}

export default function QuestionSetPanel({ questionSets, onSelect }: QuestionSetPanelProps) {
  if (questionSets.length === 0) {
    return (
      <EmptyState
        icon="❓"
        title="No question sets"
        description="Create question sets to speed up your workflow"
      />
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
      {questionSets.map((qs) => (
        <QuestionSetCard
          key={qs.id}
          questionSet={qs}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
