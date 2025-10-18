// src/components/chat/AddToQuestionnaireButton.tsx
'use client';

import { useState } from 'react';
import { Plus, Check } from 'lucide-react';

interface AddToQuestionnaireButtonProps {
  onAdd: () => Promise<void>;
  disabled?: boolean;
}

export default function AddToQuestionnaireButton({
  onAdd,
  disabled = false,
}: AddToQuestionnaireButtonProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [isAdded, setIsAdded] = useState(false);

  console.log('🔘 [AddToQuestionnaireButton] Rendering:', { isAdding, isAdded, disabled });

  const handleClick = async () => {
    if (isAdding || isAdded) return;

    try {
      setIsAdding(true);
      await onAdd();
      setIsAdded(true);
    } catch (error) {
      console.error('Error adding to questionnaire:', error);
      setIsAdded(false);
    } finally {
      setIsAdding(false);
    }
  };

  if (isAdded) {
    return (
      <div className="questionnaire-button-added inline-flex items-center gap-2 px-4 py-2 mt-3 bg-green-900/40 text-green-300 border-2 border-green-700 rounded-lg font-semibold text-sm">
        <Check className="w-4 h-4" />
        Добавлено в анкету
      </div>
    );
  }

  return (
    <button
      onClick={handleClick}
      disabled={disabled || isAdding}
      className="add-to-questionnaire-button inline-flex items-center gap-2 px-4 py-2 mt-3 bg-gray-800 text-green-400 border-2 border-green-600 rounded-lg font-semibold text-sm transition-all duration-200 hover:bg-green-600 hover:text-white hover:border-green-500 hover:-translate-y-0.5 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
    >
      {isAdding ? (
        <>
          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          Добавление...
        </>
      ) : (
        <>
          <Plus className="w-4 h-4" />
          Добавить в анкету
        </>
      )}
    </button>
  );
}
