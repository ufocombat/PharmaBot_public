// src/components/settings/ModelsSettings.tsx
'use client';

import { useState, useEffect } from 'react';
import { Save, Info } from 'lucide-react';
import { settingsApi, ModelSettings as ModelSettingsType, AvailableModels } from '@/lib/settingsApi';

export default function ModelsSettings() {
  const [availableModels, setAvailableModels] = useState<AvailableModels | null>(null);
  const [currentSettings, setCurrentSettings] = useState<ModelSettingsType | null>(null);
  const [selectedLLM, setSelectedLLM] = useState('');
  const [selectedEmbedding, setSelectedEmbedding] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setIsLoading(true);
    setError('');

    try {
      const [models, current] = await Promise.all([
        settingsApi.getAvailableModels(),
        settingsApi.getCurrentModels()
      ]);
      setAvailableModels(models);
      setCurrentSettings(current);
      setSelectedLLM(current.llm_model);
      setSelectedEmbedding(current.embedding_model);
    } catch (err: any) {
      setError('Не удалось загрузить настройки моделей');
      console.error('Failed to load settings:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    if (!currentSettings) return;

    setIsSaving(true);
    setError('');
    setSuccess('');

    try {
      const newSettings = await settingsApi.updateModels({
        llm_model: selectedLLM,
        embedding_model: selectedEmbedding
      });
      setCurrentSettings(newSettings);
      setSuccess('Настройки моделей сохранены успешно!');

      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError('Ошибка при сохранении настроек');
      console.error('Failed to save settings:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const hasChanges = currentSettings &&
    (selectedLLM !== currentSettings.llm_model ||
     selectedEmbedding !== currentSettings.embedding_model);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-white mb-2">
          Настройки моделей
        </h2>
        <p className="text-gray-400 text-sm">
          Выбор моделей OpenAI для генерации ответов и векторного поиска
        </p>
      </div>

      {/* Info block */}
      <div className="bg-blue-900/20 border border-blue-700 rounded-lg p-4">
        <div className="flex gap-3">
          <Info className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-blue-200">
            <p className="font-semibold mb-1">Важная информация:</p>
            <ul className="space-y-1 list-disc list-inside">
              <li>LLM модель используется для генерации ответов на вопросы</li>
              <li>Embedding модель используется для векторного поиска в документах</li>
              <li>⚠️ При изменении embedding модели необходимо переиндексировать все документы</li>
            </ul>
          </div>
        </div>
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

      {availableModels && currentSettings ? (
        <div className="space-y-6">
          {/* LLM Model Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Модель для генерации ответов (LLM)
            </label>
            <select
              value={selectedLLM}
              onChange={(e) => setSelectedLLM(e.target.value)}
              disabled={isSaving}
              className="w-full px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg
                         text-white text-sm
                         focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                         disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {availableModels.llm_models.map((model) => (
                <option key={model} value={model}>
                  {model}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-gray-500">
              Текущая модель: <span className="text-gray-400 font-medium">{currentSettings.llm_model}</span>
            </p>
          </div>

          {/* Embedding Model Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Модель для векторного поиска (Embedding)
            </label>
            <select
              value={selectedEmbedding}
              onChange={(e) => setSelectedEmbedding(e.target.value)}
              disabled={isSaving}
              className="w-full px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg
                         text-white text-sm
                         focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                         disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {availableModels.embedding_models.map((model) => (
                <option key={model} value={model}>
                  {model}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-gray-500">
              Текущая модель: <span className="text-gray-400 font-medium">{currentSettings.embedding_model}</span>
            </p>
          </div>

          {/* Save button */}
          <div className="flex gap-3">
            <button
              onClick={handleSave}
              disabled={!hasChanges || isSaving}
              className={`
                inline-flex items-center gap-2 px-6 py-3 rounded-lg font-semibold text-sm
                transition-all duration-200
                ${hasChanges && !isSaving
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-gray-700 text-gray-400 cursor-not-allowed'
                }
              `}
            >
              {isSaving ? (
                <>
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  Сохранение...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Сохранить
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        <p className="text-gray-400">Нет доступных моделей</p>
      )}
    </div>
  );
}
