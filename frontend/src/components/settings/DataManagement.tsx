// src/components/settings/DataManagement.tsx
'use client';

import { useState } from 'react';
import { Trash2, AlertTriangle } from 'lucide-react';
import { chatApi } from '@/lib/chatApi';

export default function DataManagement() {
  const [isClearing, setIsClearing] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleClearAllChats = async () => {
    setIsClearing(true);
    setError('');
    setSuccess('');

    try {
      await chatApi.clearAllChats();
      setSuccess('Все данные успешно удалены!');
      setShowConfirm(false);

      // Clear success message after 3 seconds and reload page
      setTimeout(() => {
        setSuccess('');
        window.location.href = '/';
      }, 2000);
    } catch (err: any) {
      setError('Ошибка при очистке данных');
      console.error('Failed to clear chats:', err);
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-white mb-2">
          Управление данными
        </h2>
        <p className="text-gray-400 text-sm">
          Удаление всех чатов, сообщений и загруженных документов
        </p>
      </div>

      {/* Error message */}
      {error && (
        <div className="bg-red-900/20 border border-red-700 rounded-lg p-4">
          <p className="text-sm text-red-200">{error}</p>
        </div>
      )}

      {/* Success message */}
      {success && (
        <div className="bg-green-900/20 border border-green-700 rounded-lg p-4">
          <p className="text-sm text-green-200">{success}</p>
        </div>
      )}

      {/* Clear all section */}
      <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-6">
        {!showConfirm ? (
          <>
            <div className="flex items-start gap-4 mb-4">
              <div className="p-3 bg-red-900/20 border border-red-700 rounded-lg">
                <Trash2 className="w-6 h-6 text-red-400" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-white mb-2">
                  Очистить все данные
                </h3>
                <p className="text-sm text-gray-400 mb-4">
                  Удалить все чаты, сообщения и загруженные документы из системы
                </p>
                <ul className="text-sm text-gray-400 space-y-1 list-disc list-inside">
                  <li>Будут удалены все чаты и сообщения</li>
                  <li>Будут удалены все загруженные документы</li>
                  <li>Будут удалены все векторные индексы</li>
                  <li>Анкеты и наборы вопросов останутся</li>
                </ul>
              </div>
            </div>

            <button
              onClick={() => setShowConfirm(true)}
              disabled={isClearing}
              className="
                inline-flex items-center gap-2 px-6 py-3 rounded-lg font-semibold text-sm
                transition-all duration-200
                bg-red-900/40 text-red-300 border border-red-700
                hover:bg-red-900/60 hover:text-red-200
                disabled:opacity-50 disabled:cursor-not-allowed
              "
            >
              <Trash2 className="w-4 h-4" />
              Очистить все данные
            </button>
          </>
        ) : (
          <>
            <div className="bg-red-900/30 border border-red-700 rounded-lg p-4 mb-4">
              <div className="flex items-start gap-3 mb-3">
                <AlertTriangle className="w-6 h-6 text-red-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-base font-bold text-red-300 mb-2">
                    ⚠️ Подтверждение удаления
                  </p>
                  <p className="text-sm text-red-200 mb-3">
                    Вы уверены, что хотите удалить ВСЕ данные? Это действие необратимо!
                  </p>
                  <div className="bg-red-900/50 rounded p-3">
                    <p className="text-xs font-semibold text-red-300 mb-2">
                      Будет удалено:
                    </p>
                    <ul className="text-xs text-red-200 space-y-1">
                      <li>✗ Все чаты и история сообщений</li>
                      <li>✗ Все загруженные PDF документы</li>
                      <li>✗ Все векторные индексы (FAISS)</li>
                      <li>✓ Анкеты и вопросы останутся</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleClearAllChats}
                disabled={isClearing}
                className="
                  flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg font-semibold text-sm
                  transition-all duration-200
                  bg-red-600 text-white hover:bg-red-700
                  disabled:opacity-50 disabled:cursor-not-allowed
                "
              >
                {isClearing ? (
                  <>
                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    Удаление...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    Подтвердить удаление
                  </>
                )}
              </button>

              <button
                onClick={() => setShowConfirm(false)}
                disabled={isClearing}
                className="
                  flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg font-semibold text-sm
                  transition-all duration-200
                  bg-gray-700 text-white hover:bg-gray-600
                  disabled:opacity-50 disabled:cursor-not-allowed
                "
              >
                Отмена
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
