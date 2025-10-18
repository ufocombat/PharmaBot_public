// src/components/layout/Sidebar.tsx
'use client';

import Button from '@/components/ui/Button';
import Image from 'next/image';
import { useChatContext } from '@/context/ChatContext';
import ChatList from '@/components/chat/ChatList';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { questionApi } from '@/lib/questionApi';
import { QuestionSet } from '@/types/question';
import { chatApi } from '@/lib/chatApi';
import { exportApi } from '@/lib/exportApi';
import { GoogleSheetExport } from '@/types/googleSheetExport';
import SettingsModal from './SettingsModal';
import Dropdown from '@/components/ui/Dropdown';
import OtkProgressModal from '@/components/otk/OtkProgressModal';
import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3510';

export default function Sidebar() {
  const { createNewChat, refreshChats } = useChatContext();
  const router = useRouter();
  const [questionSets, setQuestionSets] = useState<QuestionSet[]>([]);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [googleSheetExports, setGoogleSheetExports] = useState<GoogleSheetExport[]>([]);
  const [hoveredExportId, setHoveredExportId] = useState<string | null>(null);
  const [deletingExportId, setDeletingExportId] = useState<string | null>(null);

  // OTK Modal state
  const [otkModalOpen, setOtkModalOpen] = useState(false);
  const [otkDocumentId, setOtkDocumentId] = useState<string>('');
  const [otkDocumentName, setOtkDocumentName] = useState<string>('');
  const [otkCheckId, setOtkCheckId] = useState<string>('');

  // Track which exports are linked to documents (OTK available)
  const [otkAvailableSheets, setOtkAvailableSheets] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadQuestionSets();
    loadGoogleSheetExports();
    loadDocumentsForOtk();

    // Listen for custom event when new export is created
    const handleExportCreated = () => {
      loadGoogleSheetExports();
      loadDocumentsForOtk();
    };

    window.addEventListener('googleSheetExported', handleExportCreated);

    return () => {
      window.removeEventListener('googleSheetExported', handleExportCreated);
    };
  }, []);

  const loadQuestionSets = async () => {
    try {
      const sets = await questionApi.listQuestionSets(undefined, 0, 5);
      setQuestionSets(sets);
    } catch (error) {
      console.error('Failed to load question sets:', error);
    }
  };

  const loadGoogleSheetExports = async () => {
    try {
      const response = await exportApi.listExports({ limit: 10 });
      setGoogleSheetExports(response.items);
    } catch (error) {
      console.error('Failed to load Google Sheets exports:', error);
    }
  };

  const loadDocumentsForOtk = async () => {
    try {
      // Get all documents with google_sheet_id
      const response = await axios.get(`${API_BASE_URL}/api/v1/documents`);
      const documents = response.data;

      // Create a Set of spreadsheet IDs that have linked documents
      const sheetIds = new Set<string>();
      documents.forEach((doc: any) => {
        if (doc.google_sheet_id) {
          sheetIds.add(doc.google_sheet_id);
        }
      });

      setOtkAvailableSheets(sheetIds);
    } catch (error) {
      console.error('Failed to load documents for OTK:', error);
    }
  };

  const handleNewChat = () => {
    createNewChat();
  };

  const handleManageQuestions = () => {
    router.push('/questions');
  };

  const handleClearAllChats = async () => {
    await chatApi.clearAllChats();
    await refreshChats();
    // Clear localStorage
    if (typeof window !== 'undefined') {
      localStorage.removeItem('currentChatId');
    }
    // Redirect to home to create new chat
    router.push('/');
  };

  const handleDeleteExport = async (exportId: string) => {
    // Set deleting state
    setDeletingExportId(exportId);

    try {
      await exportApi.deleteExport(exportId);
      // Refresh the list
      await loadGoogleSheetExports();
    } catch (error) {
      console.error('Failed to delete export:', error);
    } finally {
      // Clear deleting state
      setDeletingExportId(null);
    }
  };

  const handleRunOtkFromExport = async (exp: GoogleSheetExport) => {
    try {
      // Get document by spreadsheet_id
      const response = await axios.get(
        `${API_BASE_URL}/api/v1/documents/by-sheet/${exp.spreadsheet_id}`
      );
      const document = response.data;

      // Start OTK check
      const otkResponse = await axios.post(
        `${API_BASE_URL}/api/v1/otk/documents/${document.id}/run-otk`,
        { model: 'claude-sonnet-4-20250514' }
      );

      // Open OTK modal
      setOtkDocumentId(document.id);
      setOtkDocumentName(exp.title);
      setOtkCheckId(otkResponse.data.checkId);
      setOtkModalOpen(true);
    } catch (error: any) {
      console.error('Failed to run OTK:', error);

      // Check if it's a 404 error (document not found)
      if (error.response?.status === 404) {
        alert('ОТК недоступен для этого документа.\n\nЭтот экспорт был создан из чата, а не из загруженного PDF документа.\n\nОТК работает только для загруженных PDF документов.');
      } else if (error.response?.data?.detail) {
        alert(`Ошибка: ${error.response.data.detail}`);
      } else {
        alert('Не удалось запустить ОТК. Проверьте консоль для деталей.');
      }
    }
  };

  return (
    <aside className="w-64 bg-gray-800 border-r border-gray-700 flex flex-col">
      {/* Logo */}
      <div className="p-4 border-b border-gray-700">
        <h1 className="text-xl font-bold text-white flex items-center gap-3">
          <Image src="/images/chem.svg" alt="PharmaBot" width={40} height={40} />
          PharmaBot
        </h1>
      </div>

      {/* New Chat Button */}
      <div className="p-4 border-b border-gray-700/50">
        <Button className="w-full" variant="primary" onClick={handleNewChat}>
          <span className="mr-2">+</span>
          Новый чат
        </Button>
      </div>

      {/* Documents Section */}
      <div className="px-4 py-4 border-b border-gray-700/50">
        <h2 className="text-sm font-semibold text-gray-400 mb-2 uppercase">
          Документы Google Sheets
        </h2>
        {googleSheetExports.length === 0 ? (
          <div className="text-sm text-gray-500 italic">
            Нет документов
          </div>
        ) : (
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {googleSheetExports.map((exp) => (
              <div
                key={exp.id}
                className="relative"
                onMouseEnter={() => setHoveredExportId(exp.id)}
                onMouseLeave={() => setHoveredExportId(null)}
              >
                {deletingExportId === exp.id ? (
                  // Show loading indicator while deleting
                  <div className="w-full px-2 py-1.5 rounded text-sm bg-gray-700/30">
                    <div className="flex items-center gap-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>
                      <span className="text-gray-400 text-xs">Удаление...</span>
                    </div>
                  </div>
                ) : (
                  // Show normal document item with dropdown menu
                  <button
                    onClick={() => window.open(exp.spreadsheet_url, '_blank')}
                    className="w-full text-left px-2 py-1.5 rounded text-sm text-gray-300 hover:bg-gray-700/50 hover:text-white transition-colors"
                    title={exp.title}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="truncate flex items-center gap-1">
                          {exp.title}
                          {otkAvailableSheets.has(exp.spreadsheet_id) && (
                            <span className="text-green-500 text-xs" title="ОТК доступен">📄</span>
                          )}
                        </div>
                        <div className="text-xs text-gray-500">
                          {new Date(exp.created_at).toLocaleDateString('ru-RU', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric'
                          })}{' '}
                          {new Date(exp.created_at).toLocaleTimeString('ru-RU', {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </div>
                      </div>
                      {hoveredExportId === exp.id && (
                        <div className="flex-shrink-0 mt-2" onClick={(e) => e.stopPropagation()}>
                          <Dropdown
                            trigger={
                              <div className="p-1 hover:bg-gray-700 rounded transition-colors flex items-center justify-center">
                                <div className="flex gap-[3px] opacity-70 hover:opacity-100">
                                  <div className="w-1 h-1 bg-gray-400 rounded-full"></div>
                                  <div className="w-1 h-1 bg-gray-400 rounded-full"></div>
                                  <div className="w-1 h-1 bg-gray-400 rounded-full"></div>
                                </div>
                              </div>
                            }
                            items={[
                              // Show OTK button only if export is linked to a document
                              ...(otkAvailableSheets.has(exp.spreadsheet_id) ? [{
                                label: 'Запустить ОТК',
                                onClick: () => handleRunOtkFromExport(exp),
                                icon: <span>🔍</span>,
                              }] : []),
                              {
                                label: 'Удалить',
                                onClick: () => handleDeleteExport(exp.id),
                                icon: (
                                  <Image
                                    src="/images/delete32.svg"
                                    alt=""
                                    width={14}
                                    height={14}
                                  />
                                ),
                                variant: 'danger',
                              },
                            ]}
                            align="right"
                          />
                        </div>
                      )}
                    </div>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Question Sets Section */}
      <div className="px-4 py-4 border-b border-gray-700/50">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-semibold text-gray-400 uppercase">
            Наборы вопросов
          </h2>
          <button
            onClick={handleManageQuestions}
            className="p-1 hover:bg-gray-700 rounded transition-colors"
            title="Управление наборами вопросов"
          >
            <Image
              src="/images/options.svg"
              alt="Управление"
              width={24}
              height={24}
              className="opacity-70 hover:opacity-100 transition-opacity"
            />
          </button>
        </div>
        {questionSets.length === 0 ? (
          <div className="text-sm text-gray-500 italic">
            Нет наборов вопросов
          </div>
        ) : (
          <div className="space-y-1">
            {questionSets.map((set) => (
              <button
                key={set.id}
                onClick={handleManageQuestions}
                className="w-full text-left px-2 py-1.5 rounded text-sm text-gray-300 hover:bg-gray-700/50 hover:text-white transition-colors"
                title={`${set.questionsCount} ${set.questionsCount === 1 ? 'вопрос' : 'вопросов'}`}
              >
                <div className="truncate">{set.title}</div>
                <div className="text-xs text-gray-500">
                  {set.questionsCount} {set.questionsCount === 1 ? 'вопрос' : 'вопросов'}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Chat History */}
      <div className="flex-1 px-4 pt-4 pb-2 overflow-auto">
        <h2 className="text-sm font-semibold text-gray-400 mb-2 uppercase">
          История чатов
        </h2>
        <ChatList />
      </div>

      {/* Settings */}
      <div className="p-4 border-t border-gray-700 space-y-2">
        <Button
          variant="ghost"
          className="w-full justify-start"
          onClick={() => router.push('/documents')}
        >
          📄 Документы
        </Button>
        <Button
          variant="ghost"
          className="w-full justify-start"
          onClick={() => window.location.href = '/settings'}
        >
          ⚙️ Настройки
        </Button>
      </div>

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onClearAllChats={handleClearAllChats}
      />

      {/* OTK Progress Modal */}
      {otkModalOpen && otkDocumentId && otkCheckId && (
        <OtkProgressModal
          documentId={otkDocumentId}
          checkId={otkCheckId}
          documentName={otkDocumentName}
          isOpen={otkModalOpen}
          onClose={() => setOtkModalOpen(false)}
        />
      )}
    </aside>
  );
}
