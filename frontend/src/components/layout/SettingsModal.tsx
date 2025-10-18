// src/components/layout/SettingsModal.tsx
'use client';

import { useState, useEffect } from 'react';
import Button from '@/components/ui/Button';
import { settingsApi, ModelSettings, AvailableModels } from '@/lib/settingsApi';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onClearAllChats: () => Promise<void>;
}

export default function SettingsModal({ isOpen, onClose, onClearAllChats }: SettingsModalProps) {
  const [isClearing, setIsClearing] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Model settings state
  const [availableModels, setAvailableModels] = useState<AvailableModels | null>(null);
  const [currentSettings, setCurrentSettings] = useState<ModelSettings | null>(null);
  const [selectedLLM, setSelectedLLM] = useState('');
  const [selectedEmbedding, setSelectedEmbedding] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadSettings();
    }
  }, [isOpen]);

  const loadSettings = async () => {
    try {
      const [models, current] = await Promise.all([
        settingsApi.getAvailableModels(),
        settingsApi.getCurrentModels()
      ]);
      setAvailableModels(models);
      setCurrentSettings(current);
      setSelectedLLM(current.llm_model);
      setSelectedEmbedding(current.embedding_model);
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  };

  const handleSaveModels = async () => {
    try {
      setIsSaving(true);
      const newSettings = await settingsApi.updateModels({
        llm_model: selectedLLM,
        embedding_model: selectedEmbedding
      });
      setCurrentSettings(newSettings);
      alert('Настройки моделей сохранены! Перезагрузите страницу для применения изменений.');
    } catch (error) {
      console.error('Failed to save settings:', error);
      alert('Ошибка при сохранении настроек');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  const handleClearAllChats = async () => {
    try {
      setIsClearing(true);
      await onClearAllChats();
      setShowConfirm(false);
      onClose();
    } catch (error) {
      console.error('Failed to clear chats:', error);
      alert('Ошибка при очистке чатов');
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-gray-800 rounded-lg shadow-xl w-full max-w-md mx-4">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-700">
          <h2 className="text-xl font-semibold text-white">Настройки</h2>
        </div>

        {/* Content */}
        <div className="px-6 py-4 space-y-4 max-h-[70vh] overflow-y-auto">
          {/* Model Settings Section */}
          <div className="border border-gray-700 rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold text-gray-300">Настройки моделей</h3>

            {availableModels && currentSettings ? (
              <>
                {/* LLM Model Selection */}
                <div>
                  <label className="block text-xs text-gray-400 mb-2">
                    Модель для генерации ответов (LLM)
                  </label>
                  <select
                    value={selectedLLM}
                    onChange={(e) => setSelectedLLM(e.target.value)}
                    className="w-full bg-gray-700 text-white border border-gray-600 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
                    disabled={isSaving}
                  >
                    {availableModels.llm_models.map((model) => (
                      <option key={model} value={model}>
                        {model}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Embedding Model Selection */}
                <div>
                  <label className="block text-xs text-gray-400 mb-2">
                    Модель для векторного поиска (Embedding)
                  </label>
                  <select
                    value={selectedEmbedding}
                    onChange={(e) => setSelectedEmbedding(e.target.value)}
                    className="w-full bg-gray-700 text-white border border-gray-600 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
                    disabled={isSaving}
                  >
                    {availableModels.embedding_models.map((model) => (
                      <option key={model} value={model}>
                        {model}
                      </option>
                    ))}
                  </select>
                </div>

                <Button
                  variant="primary"
                  onClick={handleSaveModels}
                  disabled={isSaving || (selectedLLM === currentSettings.llm_model && selectedEmbedding === currentSettings.embedding_model)}
                  className="w-full"
                >
                  {isSaving ? 'Сохранение...' : 'Сохранить настройки'}
                </Button>

                <p className="text-xs text-gray-500 italic">
                  ⚠️ После изменения embedding модели необходимо переиндексировать документы
                </p>
              </>
            ) : (
              <p className="text-sm text-gray-400">Загрузка...</p>
            )}
          </div>

          {/* Clear All Chats Section */}
          <div className="border border-gray-700 rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold text-gray-300">Управление данными</h3>

            {!showConfirm ? (
              <>
                <p className="text-sm text-gray-400">
                  Удалить все чаты, сообщения и загруженные документы
                </p>
                <Button
                  variant="danger"
                  onClick={() => setShowConfirm(true)}
                  className="w-full"
                  disabled={isClearing}
                >
                  Очистить все чаты
                </Button>
              </>
            ) : (
              <>
                <div className="bg-red-900/20 border border-red-700 rounded p-3">
                  <p className="text-sm text-red-400 font-medium mb-2">
                    ⚠️ Внимание!
                  </p>
                  <p className="text-xs text-red-300">
                    Будут удалены ВСЕ данные:
                  </p>
                  <ul className="text-xs text-red-300 list-disc list-inside mt-1 space-y-1">
                    <li>Все чаты и сообщения</li>
                    <li>Все загруженные документы</li>
                    <li>Все векторные индексы</li>
                  </ul>
                  <p className="text-xs text-red-400 mt-2 font-medium">
                    Это действие необратимо!
                  </p>
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="danger"
                    onClick={handleClearAllChats}
                    disabled={isClearing}
                    className="flex-1"
                  >
                    {isClearing ? 'Очистка...' : 'Подтвердить удаление'}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => setShowConfirm(false)}
                    disabled={isClearing}
                    className="flex-1"
                  >
                    Отмена
                  </Button>
                </div>
              </>
            )}
          </div>

          {/* Future sections can be added here */}
          {/* Example:
          <div className="border border-gray-700 rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold text-gray-300">Другие настройки</h3>
            <p className="text-sm text-gray-400">Здесь будут другие опции</p>
          </div>
          */}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-700 flex justify-end">
          <Button variant="secondary" onClick={onClose} disabled={isClearing}>
            Закрыть
          </Button>
        </div>
      </div>
    </div>
  );
}
