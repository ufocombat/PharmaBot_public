// src/components/questions/QuestionSetEditor.tsx
'use client';

import { QuestionSetWithQuestions, QuestionUpdate } from '@/types/question';
import { useState, useEffect, useRef } from 'react';
import { Plus, Edit2, Download, Upload } from 'lucide-react';
import QuestionCard from './QuestionCard';
import EmptyQuestionsState from './EmptyQuestionsState';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface QuestionSetEditorProps {
  questionSet: QuestionSetWithQuestions;
  onUpdateSet: (setId: string, data: { title?: string; description?: string }) => Promise<void>;
  onAddQuestion: () => void;
  onUpdateQuestion: (questionId: string, data: QuestionUpdate) => Promise<void>;
  onDuplicateQuestion: (questionId: string) => void;
  onDeleteQuestion: (questionId: string) => void;
  onReorderQuestions: (questionIds: string[]) => Promise<void>;
  onExportQuestionSet: () => void;
  onImportQuestionSet: () => void;
}

function SortableQuestionCard({
  question,
  onUpdate,
  onDuplicate,
  onDelete,
}: any) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: question.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <QuestionCard
        question={question}
        onUpdate={onUpdate}
        onDuplicate={onDuplicate}
        onDelete={onDelete}
        isDragging={isDragging}
        dragHandleProps={listeners}
      />
    </div>
  );
}

export default function QuestionSetEditor({
  questionSet,
  onUpdateSet,
  onAddQuestion,
  onUpdateQuestion,
  onDuplicateQuestion,
  onDeleteQuestion,
  onReorderQuestions,
  onExportQuestionSet,
  onImportQuestionSet,
}: QuestionSetEditorProps) {
  const [title, setTitle] = useState(questionSet.title);
  const [description, setDescription] = useState(questionSet.description || '');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [isSavingTitle, setIsSavingTitle] = useState(false);
  const [questions, setQuestions] = useState(questionSet.questionItems);

  const titleInputRef = useRef<HTMLInputElement>(null);
  const saveTimeoutRef = useRef<NodeJS.Timeout>();

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Update local state when prop changes
  useEffect(() => {
    setQuestions(questionSet.questionItems);
  }, [questionSet.questionItems]);

  // Autosave title and description
  useEffect(() => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    if (
      title === questionSet.title &&
      description === (questionSet.description || '')
    ) {
      return;
    }

    saveTimeoutRef.current = setTimeout(async () => {
      try {
        setIsSavingTitle(true);
        await onUpdateSet(questionSet.id, {
          title: title !== questionSet.title ? title : undefined,
          description: description !== (questionSet.description || '') ? description : undefined,
        });
      } catch (error) {
        console.error('Failed to save question set:', error);
      } finally {
        setIsSavingTitle(false);
      }
    }, 500);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [title, description, questionSet, onUpdateSet]);

  // Focus title input when editing
  useEffect(() => {
    if (isEditingTitle && titleInputRef.current) {
      titleInputRef.current.focus();
      titleInputRef.current.select();
    }
  }, [isEditingTitle]);

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = questions.findIndex((q) => q.id === active.id);
      const newIndex = questions.findIndex((q) => q.id === over.id);

      const newQuestions = arrayMove(questions, oldIndex, newIndex);
      setQuestions(newQuestions);

      // Save new order to backend
      await onReorderQuestions(newQuestions.map((q) => q.id));
    }
  };

  const hasQuestions = questions.length > 0;

  return (
    <div className="h-full flex flex-col bg-gray-900">
      {/* Header */}
      <div className="border-b border-gray-700 p-6 space-y-4">
        {/* Title */}
        <div className="flex items-center gap-3">
          {isEditingTitle ? (
            <input
              ref={titleInputRef}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => setIsEditingTitle(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setIsEditingTitle(false);
              }}
              className="flex-1 text-2xl font-bold bg-transparent border-none text-white focus:outline-none"
              maxLength={120}
            />
          ) : (
            <>
              <h1 className="flex-1 text-2xl font-bold text-white">
                {title}
              </h1>
              <button
                onClick={() => setIsEditingTitle(true)}
                className="p-2 text-gray-500 hover:text-gray-300 hover:bg-gray-800 rounded transition-colors"
                title="Редактировать название"
              >
                <Edit2 size={18} />
              </button>
            </>
          )}
          {isSavingTitle && (
            <span className="text-xs text-gray-500">Сохранение...</span>
          )}
        </div>

        {/* Description */}
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Описание анкеты (необязательно)"
          rows={2}
          className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-600 focus:outline-none focus:border-blue-600 resize-none"
        />

        {/* Actions */}
        <div className="flex items-center gap-3">
          <button
            onClick={onAddQuestion}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            <Plus size={16} />
            Добавить вопрос
          </button>
          <button
            onClick={onExportQuestionSet}
            disabled={!hasQuestions}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              hasQuestions
                ? 'bg-gray-700 hover:bg-gray-600 text-white'
                : 'bg-gray-800 text-gray-600 cursor-not-allowed'
            }`}
            title={hasQuestions ? 'Экспорт в JSON' : 'Добавьте хотя бы один вопрос'}
          >
            <Download size={16} />
            Экспорт
          </button>
          <button
            onClick={onImportQuestionSet}
            className="flex items-center gap-2 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white text-sm font-medium rounded-lg transition-colors"
            title="Импорт из JSON"
          >
            <Upload size={16} />
            Импорт
          </button>
          <div className="flex-1" />
          <span className="text-sm text-gray-500">
            {questions.length} {questions.length === 1 ? 'вопрос' : 'вопросов'}
          </span>
        </div>
      </div>

      {/* Questions list */}
      <div className="flex-1 overflow-y-auto p-6">
        {!hasQuestions ? (
          <EmptyQuestionsState onAddQuestion={onAddQuestion} />
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={questions.map((q) => q.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-4">
                {questions.map((question) => (
                  <SortableQuestionCard
                    key={question.id}
                    question={question}
                    onUpdate={onUpdateQuestion}
                    onDuplicate={onDuplicateQuestion}
                    onDelete={onDeleteQuestion}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>
    </div>
  );
}
