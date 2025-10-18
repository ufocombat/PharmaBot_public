// src/components/chat/QuestionnaireMessage.tsx
'use client';

import { QuestionnaireData } from '@/types/chat';
import QuestionnaireTable from './QuestionnaireTable';
import { exportQuestionnaireToJSON } from '@/lib/exportUtils';
import { exportApi } from '@/lib/exportApi';
import { useToast } from '@/context/ToastContext';
import { useState, useMemo } from 'react';
import { countChatAddedQuestions } from '@/lib/questionnaireUtils';
import axios from 'axios';
import OtkProgressModal from '@/components/otk/OtkProgressModal';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3510';

interface QuestionnaireMessageProps {
  data: QuestionnaireData;
  chatId?: string;
  documentId?: string;
}

export default function QuestionnaireMessage({ data, chatId, documentId }: QuestionnaireMessageProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [isExportingToSheets, setIsExportingToSheets] = useState(false);
  const [isRunningOtk, setIsRunningOtk] = useState(false);
  const { showSuccess, showError } = useToast();

  // OTK Modal state
  const [otkModalOpen, setOtkModalOpen] = useState(false);
  const [otkDocumentId, setOtkDocumentId] = useState<string>('');
  const [otkCheckId, setOtkCheckId] = useState<string>('');

  // Handle answer update from OTK modal
  const handleAnswerUpdate = (questionIndex: number, newAnswer: string) => {
    showSuccess(`Ответ обновлен для вопроса #${questionIndex + 1}!\n\nНовый ответ: ${newAnswer}\n\nПримечание: Изменения видны только в этом сеансе. Для сохранения создайте новый экспорт в Google Sheets.`);
    console.log(`Answer updated for question ${questionIndex}:`, newAnswer);
  };

  // Debug logging
  console.log('🔍 [QuestionnaireMessage] Rendering with data:', {
    questionnaireName: data.questionnaireName,
    totalQuestions: data.questions?.length || 0,
    questions: data.questions?.map((q, i) => ({
      index: i,
      title: q.title,
      addedFromChat: q.addedFromChat || false
    })),
    answers: Object.keys(data.answers || {}).length
  });

  // Count how many questions were added from chat
  const chatAddedCount = useMemo(() => countChatAddedQuestions(data), [data]);

  const handleExport = async () => {
    try {
      setIsExporting(true);
      await exportQuestionnaireToJSON(data);
      showSuccess('JSON файл успешно скачан');
    } catch (error) {
      console.error('Ошибка при экспорте анкеты:', error);
      showError('Ошибка при экспорте данных анкеты');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportToGoogleSheets = async () => {
    try {
      setIsExportingToSheets(true);

      // Prepare questions and answers for export
      const questionsAndAnswers = data.questions.map((question, index) => ({
        question: question.title,
        answer: data.answers[index] || 'Нет ответа'
      }));

      console.log('🚀 Exporting to Google Sheets:', {
        questionnaireName: data.questionnaireName,
        questionsCount: questionsAndAnswers.length
      });

      const result = await exportApi.exportToGoogleSheets({
        questionnaire_name: data.questionnaireName,
        questions_and_answers: questionsAndAnswers,
        chat_id: chatId
      });

      console.log('✅ Export successful:', result);

      // Trigger event to update sidebar
      window.dispatchEvent(new CustomEvent('googleSheetExported'));

      // Show success message with link
      showSuccess(
        `Документ создан в Google Sheets! ${result.message}`
      );

      // Open the created spreadsheet in a new tab
      if (result.spreadsheet_url) {
        window.open(result.spreadsheet_url, '_blank');
      }

    } catch (error: any) {
      console.error('❌ Ошибка при экспорте в Google Sheets:', error);

      // Extract error message from API response
      const errorMessage = error?.response?.data?.detail || error.message || 'Неизвестная ошибка';
      showError(`Ошибка при создании документа: ${errorMessage}`);
    } finally {
      setIsExportingToSheets(false);
    }
  };

  const handleRunOtk = async () => {
    try {
      setIsRunningOtk(true);

      // Prepare questions and answers
      const questionsAndAnswers = data.questions.map((question, index) => ({
        question: question.title,
        answer: data.answers[index] || ''
      }));

      console.log('🔍 Starting OTK for questionnaire:', {
        questionnaireName: data.questionnaireName,
        questionsCount: questionsAndAnswers.length
      });

      // Start OTK check (returns immediately with checkId)
      const response = await axios.post(
        `${API_BASE_URL}/api/v1/otk/verify-questionnaire`,
        {
          questionnaire_name: data.questionnaireName,
          questions_and_answers: questionsAndAnswers,
          model: 'claude-sonnet-4-20250514',
          document_id: documentId || null  // Pass document ID if available
        }
      );

      console.log('✅ OTK started:', response.data);

      // Open OTK progress modal
      setOtkDocumentId(response.data.documentId); // Will be "questionnaire"
      setOtkCheckId(response.data.checkId);
      setOtkModalOpen(true);
      setIsRunningOtk(false);

    } catch (error: any) {
      console.error('❌ Ошибка при запуске ОТК:', error);
      const errorMessage = error?.response?.data?.detail || error.message || 'Неизвестная ошибка';
      showError(`Ошибка при проверке анкеты: ${errorMessage}`);
      setIsRunningOtk(false);
    }
  };

  // Create unique key based on questions to force re-render when questions change
  const questionnaireKey = useMemo(
    () => `questionnaire-${data.questionSetId}-${data.questions.length}`,
    [data.questionSetId, data.questions.length]
  );

  return (
    <div className="questionnaire-message my-2">
      {chatAddedCount > 0 && (
        <div className="mb-2 px-4 py-2 bg-blue-50 border-l-4 border-blue-500 text-blue-800 text-sm rounded">
          ℹ️ Анкета обновлена: добавлено {chatAddedCount} {chatAddedCount === 1 ? 'вопрос' : 'вопросов'} из чата
        </div>
      )}
      <QuestionnaireTable
        key={questionnaireKey}
        questionnaireName={data.questionnaireName}
        questions={data.questions}
        answers={data.answers}
        currentQuestionIndex={-1}
        isCompleted={true}
        onExport={handleExport}
        onExportToGoogleSheets={handleExportToGoogleSheets}
        isExportingToSheets={isExportingToSheets}
        onRunOtk={handleRunOtk}
        isRunningOtk={isRunningOtk}
      />

      {/* OTK Progress Modal */}
      {otkModalOpen && otkCheckId && (
        <OtkProgressModal
          documentId={otkDocumentId}
          checkId={otkCheckId}
          documentName={data.questionnaireName}
          isOpen={otkModalOpen}
          onClose={() => setOtkModalOpen(false)}
        />
      )}
    </div>
  );
}
