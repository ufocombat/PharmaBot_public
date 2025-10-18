// src/app/documents/page.tsx
'use client';

import { useState, useEffect } from 'react';
import MainLayout from '@/components/layout/MainLayout';
import DocumentList from '@/components/documents/DocumentList';
import { Document } from '@/types';
import axios from 'axios';
import OtkProgressModal from '@/components/otk/OtkProgressModal';
import { ChatProvider } from '@/context/ChatContext';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3510';

function DocumentsPageContent() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([]);

  // OTK Modal state
  const [otkModalOpen, setOtkModalOpen] = useState(false);
  const [selectedDocForOtk, setSelectedDocForOtk] = useState<Document | null>(null);
  const [otkCheckId, setOtkCheckId] = useState<string>('');

  useEffect(() => {
    fetchDocuments();
  }, []);

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      const response = await axios.get<Document[]>(`${API_BASE_URL}/api/v1/documents`);
      setDocuments(response.data);
      setError(null);
    } catch (err) {
      console.error('Failed to fetch documents:', err);
      setError('Не удалось загрузить документы');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectDocument = (id: string) => {
    setSelectedDocumentIds(prev =>
      prev.includes(id)
        ? prev.filter(docId => docId !== id)
        : [...prev, id]
    );
  };

  const handleDeleteDocument = async (id: string) => {
    if (!confirm('Вы уверены, что хотите удалить этот документ?')) {
      return;
    }

    try {
      await axios.delete(`${API_BASE_URL}/api/v1/documents/${id}`);
      // Refresh documents list
      await fetchDocuments();
      // Remove from selected if it was selected
      setSelectedDocumentIds(prev => prev.filter(docId => docId !== id));
    } catch (err) {
      console.error('Failed to delete document:', err);
      alert('Ошибка при удалении документа');
    }
  };

  const handleRunOtk = async (documentId: string) => {
    const document = documents.find(d => d.id === documentId);

    if (!document) {
      alert('Документ не найден');
      return;
    }

    if (!document.has_processed_answers || !document.google_sheet_id) {
      alert('Документ должен быть обработан и экспортирован в Google Sheets перед запуском ОТК');
      return;
    }

    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/v1/otk/documents/${documentId}/run-otk`,
        {
          model: 'claude-sonnet-4-20250514'
        }
      );

      const data = response.data;
      setOtkCheckId(data.checkId);
      setSelectedDocForOtk(document);
      setOtkModalOpen(true);
    } catch (error: any) {
      console.error('Failed to start OTK:', error);
      const errorMessage = error.response?.data?.detail || 'Ошибка запуска ОТК';
      alert(errorMessage);
    }
  };

  const handleOtkModalClose = () => {
    setOtkModalOpen(false);
    setSelectedDocForOtk(null);
    setOtkCheckId('');
    // Refresh documents to update any changes
    fetchDocuments();
  };

  return (
    <MainLayout>
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="border-b border-gray-700 bg-gray-800 p-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-white">Документы</h1>
              <p className="text-sm text-gray-400 mt-1">
                Управление загруженными документами
              </p>
            </div>
            <button
              onClick={fetchDocuments}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded transition-colors"
            >
              Обновить
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto bg-gray-900">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-gray-400">Загрузка документов...</div>
            </div>
          ) : error ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-red-400">{error}</div>
            </div>
          ) : (
            <DocumentList
              documents={documents}
              selectedIds={selectedDocumentIds}
              onSelect={handleSelectDocument}
              onDelete={handleDeleteDocument}
              onRunOtk={handleRunOtk}
            />
          )}
        </div>

        {/* Statistics */}
        {documents.length > 0 && (
          <div className="border-t border-gray-700 bg-gray-800 p-3">
            <div className="text-sm text-gray-400">
              Всего документов: {documents.length} | Выбрано: {selectedDocumentIds.length}
            </div>
          </div>
        )}
      </div>

      {/* OTK Progress Modal */}
      {selectedDocForOtk && (
        <OtkProgressModal
          documentId={selectedDocForOtk.id}
          checkId={otkCheckId}
          documentName={selectedDocForOtk.name}
          isOpen={otkModalOpen}
          onClose={handleOtkModalClose}
        />
      )}
    </MainLayout>
  );
}

export default function DocumentsPage() {
  return (
    <ChatProvider>
      <DocumentsPageContent />
    </ChatProvider>
  );
}
