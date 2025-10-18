// src/app/questions/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import QuestionSetList from '@/components/questions/QuestionSetList';
import QuestionSetEditor from '@/components/questions/QuestionSetEditor';
import EmptyQuestionSetState from '@/components/questions/EmptyQuestionSetState';
import CreateQuestionSetModal from '@/components/questions/CreateQuestionSetModal';
import ImportQuestionSetModal from '@/components/questions/ImportQuestionSetModal';
import { questionApi } from '@/lib/questionApi';
import {
  exportQuestionSetToJson,
  downloadQuestionSetJson,
  ImportedQuestionSet,
} from '@/lib/exportUtils';
import {
  QuestionSet,
  QuestionSetWithQuestions,
  QuestionCreate,
  QuestionUpdate,
} from '@/types/question';

export default function QuestionsPage() {
  const router = useRouter();
  const [questionSets, setQuestionSets] = useState<QuestionSet[]>([]);
  const [selectedSet, setSelectedSet] = useState<QuestionSetWithQuestions | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingSet, setIsLoadingSet] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  // Load question sets on mount
  useEffect(() => {
    loadQuestionSets();
  }, []);

  const loadQuestionSets = async () => {
    try {
      setIsLoading(true);
      const sets = await questionApi.listQuestionSets();
      setQuestionSets(sets);
    } catch (error) {
      console.error('Failed to load question sets:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadQuestionSet = async (setId: string) => {
    try {
      setIsLoadingSet(true);
      const set = await questionApi.getQuestionSet(setId, true);
      setSelectedSet(set);
    } catch (error) {
      console.error('Failed to load question set:', error);
    } finally {
      setIsLoadingSet(false);
    }
  };

  const handleSelectSet = (setId: string) => {
    loadQuestionSet(setId);
  };

  const handleCreateSet = async (title: string, description?: string) => {
    const newSet = await questionApi.createQuestionSet({ title, description });
    setQuestionSets([newSet, ...questionSets]);
    // Automatically select the new set
    loadQuestionSet(newSet.id);
  };

  const handleUpdateSet = async (
    setId: string,
    data: { title?: string; description?: string }
  ) => {
    const updated = await questionApi.updateQuestionSet(setId, data);
    // Update in list
    setQuestionSets(
      questionSets.map((set) => (set.id === setId ? updated : set))
    );
    // Update selected set
    if (selectedSet && selectedSet.id === setId) {
      setSelectedSet({ ...selectedSet, ...data });
    }
  };

  const handleDuplicateSet = async (setId: string) => {
    try {
      const duplicated = await questionApi.duplicateQuestionSet(setId);
      setQuestionSets([duplicated, ...questionSets]);
      loadQuestionSet(duplicated.id);
    } catch (error) {
      console.error('Failed to duplicate question set:', error);
    }
  };

  const handleDeleteSet = async (setId: string) => {
    try {
      await questionApi.deleteQuestionSet(setId);
      setQuestionSets(questionSets.filter((set) => set.id !== setId));
      if (selectedSet?.id === setId) {
        setSelectedSet(null);
      }
    } catch (error) {
      console.error('Failed to delete question set:', error);
    }
  };

  const handleAddQuestion = async () => {
    if (!selectedSet) return;

    // Create a default question
    const newQuestion: QuestionCreate = {
      title: 'Новый вопрос',
      prompt: 'Изучи документ и ответь на вопрос...',
      required: true,
    };

    try {
      const created = await questionApi.createQuestion(selectedSet.id, newQuestion);

      // ✅ Update local state immediately without reload
      setSelectedSet({
        ...selectedSet,
        questionItems: [...selectedSet.questionItems, created],
      });

      // Update questions count in the list
      setQuestionSets(
        questionSets.map((set) =>
          set.id === selectedSet.id
            ? { ...set, questionsCount: set.questionsCount + 1 }
            : set
        )
      );
    } catch (error) {
      console.error('Failed to create question:', error);
    }
  };

  const handleUpdateQuestion = async (
    questionId: string,
    data: QuestionUpdate
  ) => {
    await questionApi.updateQuestion(questionId, data);
  };

  const handleDuplicateQuestion = async (questionId: string) => {
    if (!selectedSet) return;

    try {
      const duplicated = await questionApi.duplicateQuestion(questionId);

      // ✅ Update local state immediately without reload
      const originalIndex = selectedSet.questionItems.findIndex(q => q.id === questionId);
      const newQuestions = [...selectedSet.questionItems];
      newQuestions.splice(originalIndex + 1, 0, duplicated);

      setSelectedSet({
        ...selectedSet,
        questionItems: newQuestions,
      });

      // Update questions count
      setQuestionSets(
        questionSets.map((set) =>
          set.id === selectedSet.id
            ? { ...set, questionsCount: set.questionsCount + 1 }
            : set
        )
      );
    } catch (error) {
      console.error('Failed to duplicate question:', error);
    }
  };

  const handleDeleteQuestion = async (questionId: string) => {
    if (!selectedSet) return;

    try {
      await questionApi.deleteQuestion(questionId);

      // ✅ Update local state immediately without reload
      setSelectedSet({
        ...selectedSet,
        questionItems: selectedSet.questionItems.filter(q => q.id !== questionId),
      });

      // Update questions count
      setQuestionSets(
        questionSets.map((set) =>
          set.id === selectedSet.id
            ? { ...set, questionsCount: Math.max(0, set.questionsCount - 1) }
            : set
        )
      );
    } catch (error) {
      console.error('Failed to delete question:', error);
    }
  };

  const handleReorderQuestions = async (questionIds: string[]) => {
    if (!selectedSet) return;

    try {
      await questionApi.reorderQuestions(selectedSet.id, { order: questionIds });
    } catch (error) {
      console.error('Failed to reorder questions:', error);
      // Reload to restore correct order
      loadQuestionSet(selectedSet.id);
    }
  };

  const handleExportQuestionSet = () => {
    if (!selectedSet) return;

    try {
      // Export to JSON
      const exportData = exportQuestionSetToJson(selectedSet);
      downloadQuestionSetJson(exportData);
    } catch (error) {
      console.error('Failed to export question set:', error);
      alert('Ошибка при экспорте анкеты');
    }
  };

  const handleImportQuestionSet = async (data: ImportedQuestionSet) => {
    try {
      // Create new question set
      const newSet = await questionApi.createQuestionSet({
        title: data.name + ' (импорт)',
        description: data.description,
      });

      // Create all questions
      for (const question of data.questions) {
        await questionApi.createQuestion(newSet.id, question);
      }

      // Refresh list and select new set
      await loadQuestionSets();
      loadQuestionSet(newSet.id);
    } catch (error) {
      console.error('Failed to import question set:', error);
      throw new Error('Не удалось импортировать анкету');
    }
  };

  return (
    <div className="flex flex-col h-screen bg-gray-900">
      {/* Header with back button */}
      <div className="bg-gray-800 border-b border-gray-700 px-4 py-3 flex items-center gap-3">
        <button
          onClick={() => router.push('/')}
          className="flex items-center gap-2 px-3 py-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded transition-colors"
          title="Вернуться на главную"
        >
          <ArrowLeft size={20} />
          <span>Главная</span>
        </button>
        <div className="text-gray-500">|</div>
        <h1 className="text-lg font-semibold text-white">Управление наборами вопросов</h1>
      </div>

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left panel */}
        <div className="w-80 bg-gray-800 border-r border-gray-700">
          <QuestionSetList
            questionSets={questionSets}
            selectedSetId={selectedSet?.id}
            onSelectSet={handleSelectSet}
            onCreateSet={() => setIsModalOpen(true)}
            onDuplicateSet={handleDuplicateSet}
            onDeleteSet={handleDeleteSet}
            isLoading={isLoading}
          />
        </div>

        {/* Right panel */}
        <div className="flex-1">
          {isLoadingSet ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-gray-500">Загрузка...</div>
            </div>
          ) : selectedSet ? (
            <QuestionSetEditor
              questionSet={selectedSet}
              onUpdateSet={handleUpdateSet}
              onAddQuestion={handleAddQuestion}
              onUpdateQuestion={handleUpdateQuestion}
              onDuplicateQuestion={handleDuplicateQuestion}
              onDeleteQuestion={handleDeleteQuestion}
              onReorderQuestions={handleReorderQuestions}
              onExportQuestionSet={handleExportQuestionSet}
              onImportQuestionSet={() => setIsImportModalOpen(true)}
            />
          ) : questionSets.length === 0 && !isLoading ? (
            <EmptyQuestionSetState onCreateSet={() => setIsModalOpen(true)} />
          ) : (
            <div className="flex items-center justify-center h-full text-gray-500">
              Выберите набор вопросов
            </div>
          )}
        </div>
      </div>

      {/* Create modal */}
      <CreateQuestionSetModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCreate={handleCreateSet}
      />

      {/* Import modal */}
      <ImportQuestionSetModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImport={handleImportQuestionSet}
      />
    </div>
  );
}
