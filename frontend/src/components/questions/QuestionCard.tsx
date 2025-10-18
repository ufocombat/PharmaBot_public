// src/components/questions/QuestionCard.tsx
'use client';

import { Question, QuestionUpdate } from '@/types/question';
import { GripVertical, Copy, Trash2, Edit2, Check } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';

interface QuestionCardProps {
  question: Question;
  onUpdate: (questionId: string, data: QuestionUpdate) => Promise<void>;
  onDuplicate: (questionId: string) => void;
  onDelete: (questionId: string) => void;
  isDragging?: boolean;
  dragHandleProps?: any;
}

export default function QuestionCard({
  question,
  onUpdate,
  onDuplicate,
  onDelete,
  isDragging = false,
  dragHandleProps,
}: QuestionCardProps) {
  const [title, setTitle] = useState(question.title);
  const [prompt, setPrompt] = useState(question.prompt);
  const [required, setRequired] = useState(question.required);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);

  const saveTimeoutRef = useRef<NodeJS.Timeout>();

  // Autosave logic
  useEffect(() => {
    // Clear existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // Don't save if values haven't changed
    if (
      title === question.title &&
      prompt === question.prompt &&
      required === question.required
    ) {
      return;
    }

    // Set saving status
    setSaveStatus('saving');

    // Schedule save after 500ms
    saveTimeoutRef.current = setTimeout(async () => {
      try {
        setIsSaving(true);
        await onUpdate(question.id, {
          title: title !== question.title ? title : undefined,
          prompt: prompt !== question.prompt ? prompt : undefined,
          required: required !== question.required ? required : undefined,
        });
        setSaveStatus('saved');
        setTimeout(() => setSaveStatus(null), 2000);
      } catch (error) {
        console.error('Failed to save question:', error);
        setSaveStatus(null);
      } finally {
        setIsSaving(false);
      }
    }, 500);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [title, prompt, required, question, onUpdate]);

  const handleDelete = () => {
    if (confirm('Вы уверены, что хотите удалить этот вопрос?')) {
      onDelete(question.id);
    }
  };

  return (
    <div
      className={`bg-gray-800 border border-gray-700 rounded-lg p-4 transition-all ${
        isDragging ? 'opacity-50 cursor-grabbing' : ''
      } ${isEditMode ? 'border-blue-600' : ''}`}
    >
      {/* Header */}
      <div className="flex items-start gap-2 mb-3">
        <button
          {...(isEditMode ? {} : dragHandleProps)}
          className={`mt-1 touch-none ${
            isEditMode
              ? 'text-gray-600 cursor-not-allowed'
              : 'cursor-grab active:cursor-grabbing text-gray-500 hover:text-gray-400'
          }`}
          title={isEditMode ? 'Выйдите из режима редактирования' : 'Перетащите для изменения порядка'}
          disabled={isEditMode}
        >
          <GripVertical size={20} />
        </button>

        <div className="flex-1">
          {isEditMode ? (
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Заголовок вопроса"
              className="w-full bg-transparent border-none text-white font-medium focus:outline-none focus:ring-0 placeholder-gray-600"
              maxLength={120}
              autoFocus
            />
          ) : (
            <div className="text-white font-medium py-0.5">
              {title || 'Без названия'}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1">
          {/* Save status */}
          {saveStatus && (
            <span
              className={`text-xs px-2 py-0.5 rounded ${
                saveStatus === 'saving'
                  ? 'text-gray-400'
                  : 'text-green-400'
              }`}
            >
              {saveStatus === 'saving' ? 'Сохранение...' : 'Сохранено'}
            </span>
          )}

          {/* Edit mode toggle */}
          <button
            onClick={() => setIsEditMode(!isEditMode)}
            className={`p-1.5 rounded transition-colors ${
              isEditMode
                ? 'text-blue-400 bg-blue-900/30 hover:bg-blue-900/50'
                : 'text-gray-500 hover:text-gray-300 hover:bg-gray-700'
            }`}
            title={isEditMode ? 'Завершить редактирование' : 'Редактировать'}
          >
            {isEditMode ? <Check size={16} /> : <Edit2 size={16} />}
          </button>

          {/* Actions */}
          <button
            onClick={() => onDuplicate(question.id)}
            className="p-1.5 text-gray-500 hover:text-gray-300 hover:bg-gray-700 rounded transition-colors"
            title="Дублировать"
            disabled={isEditMode}
          >
            <Copy size={16} />
          </button>
          <button
            onClick={handleDelete}
            className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-red-900/20 rounded transition-colors"
            title="Удалить"
            disabled={isEditMode}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {/* Prompt - only editable in edit mode */}
      <div className="mb-3">
        <label className="block text-xs text-gray-500 mb-1.5">
          Prompt
        </label>
        {isEditMode ? (
          <>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Изучи документ и ответь: ..."
              rows={3}
              className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-600 focus:outline-none focus:border-blue-600 resize-none"
              maxLength={2000}
            />
            <div className="text-xs text-gray-600 mt-1 text-right">
              {prompt.length}/2000
            </div>
          </>
        ) : (
          <div className="text-sm text-gray-400 whitespace-pre-wrap">
            {prompt || 'Не указан'}
          </div>
        )}
      </div>

      {/* Required toggle */}
      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id={`required-${question.id}`}
          checked={required}
          onChange={(e) => setRequired(e.target.checked)}
          className="w-4 h-4 text-blue-600 bg-gray-900 border-gray-700 rounded focus:ring-blue-600 focus:ring-2"
          disabled={!isEditMode}
        />
        <label
          htmlFor={`required-${question.id}`}
          className={`text-sm cursor-pointer ${
            isEditMode ? 'text-gray-400' : 'text-gray-500'
          }`}
        >
          Обязательный вопрос
        </label>
      </div>
    </div>
  );
}
