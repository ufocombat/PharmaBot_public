// src/hooks/useDocumentIndexing.ts
import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import { Document, IndexStatus } from '@/types/document';
import { ActionButtonStatus } from '@/components/chat/ActionButtons';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3510';
const POLLING_INTERVAL = 2000; // 2 seconds
const MAX_POLLING_ATTEMPTS = 60; // 2 minutes max (60 * 2s = 120s)

interface UseDocumentIndexingOptions {
  documentId: string | null;
  enabled?: boolean;
}

interface UseDocumentIndexingReturn {
  status: ActionButtonStatus;
  fragmentCount: number;
  isIndexing: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

/**
 * Hook для отслеживания статуса индексации документа
 * Выполняет polling GET /api/v1/documents/{id}/status
 */
export function useDocumentIndexing({
  documentId,
  enabled = true
}: UseDocumentIndexingOptions): UseDocumentIndexingReturn {
  const [status, setStatus] = useState<ActionButtonStatus>('hidden');
  const [fragmentCount, setFragmentCount] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [isIndexing, setIsIndexing] = useState(false);

  const pollingAttemptsRef = useRef(0);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Функция для получения статуса документа
  const fetchDocumentStatus = useCallback(async () => {
    if (!documentId) {
      setStatus('hidden');
      setFragmentCount(0);
      return;
    }

    try {
      const response = await axios.get<Document>(
        `${API_BASE_URL}/api/v1/documents/${documentId}/status`
      );

      const doc = response.data;

      // Маппинг backend статусов на UI статусы
      const mapIndexStatusToActionStatus = (indexStatus: IndexStatus): ActionButtonStatus => {
        switch (indexStatus) {
          case 'pending':
          case 'indexing':
            return 'pending';
          case 'indexed':
            return 'ready';
          case 'failed':
            return 'error';
          default:
            return 'hidden';
        }
      };

      const actionStatus = mapIndexStatusToActionStatus(doc.index_status);
      const chunks = doc.chunk_count || 0;

      setStatus(actionStatus);
      setFragmentCount(chunks);
      setIsIndexing(doc.index_status === 'indexing' || doc.index_status === 'pending');

      if (doc.index_status === 'failed') {
        setError(doc.index_error || 'Ошибка индексации');
      } else {
        setError(null);
      }

      // Остановить polling если индексация завершена (успешно или с ошибкой)
      if (doc.index_status === 'indexed' || doc.index_status === 'failed') {
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
        }
        pollingAttemptsRef.current = 0;
      }

    } catch (err) {
      console.error('Failed to fetch document status:', err);
      setError('Не удалось получить статус документа');
      setStatus('error');

      // Stop polling on network error to prevent infinite error logs
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    }
  }, [documentId]);

  // Инициализация и polling
  useEffect(() => {
    if (!enabled || !documentId) {
      setStatus('hidden');
      setFragmentCount(0);
      setIsIndexing(false);
      return;
    }

    // Первый запрос сразу
    fetchDocumentStatus();

    // Запуск polling
    pollingAttemptsRef.current = 0;
    pollingIntervalRef.current = setInterval(async () => {
      pollingAttemptsRef.current += 1;

      // Остановить polling если превышен лимит попыток
      if (pollingAttemptsRef.current >= MAX_POLLING_ATTEMPTS) {
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
        }
        setError('Превышено время ожидания индексации');
        setStatus('error');
        return;
      }

      await fetchDocumentStatus();
    }, POLLING_INTERVAL);

    // Cleanup
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
      pollingAttemptsRef.current = 0;
    };
  }, [documentId, enabled, fetchDocumentStatus]);

  return {
    status,
    fragmentCount,
    isIndexing,
    error,
    refetch: fetchDocumentStatus
  };
}