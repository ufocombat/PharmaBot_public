// src/components/settings/GoogleDriveSettings.tsx
'use client';

import { useState, useEffect } from 'react';
import { Save, FolderOpen, CheckCircle, AlertCircle, Info } from 'lucide-react';

interface GoogleDriveSettings {
  folder_id: string | null;
  enabled: boolean;
}

export default function GoogleDriveSettings() {
  const [settings, setSettings] = useState<GoogleDriveSettings>({ folder_id: null, enabled: false });
  const [folderId, setFolderId] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setIsLoading(true);
    setError('');

    try {
      const response = await fetch('http://localhost:3510/api/v1/settings/gdrive');
      if (!response.ok) throw new Error('Не удалось загрузить настройки');

      const data = await response.json();
      setSettings(data);
      setFolderId(data.folder_id || '');
      setEnabled(data.enabled || false);
    } catch (err: any) {
      setError('Не удалось загрузить настройки Google Drive');
      console.error('Failed to load settings:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const extractFolderId = (input: string): string => {
    // If input is a URL, extract the folder ID
    const urlMatch = input.match(/folders\/([a-zA-Z0-9_-]+)/);
    if (urlMatch) {
      return urlMatch[1];
    }
    // Otherwise, assume it's already a folder ID
    return input.trim();
  };

  const handleFolderIdChange = (value: string) => {
    const extracted = extractFolderId(value);
    setFolderId(extracted);
  };

  const handleSave = async () => {
    setIsSaving(true);
    setError('');
    setSuccess('');
    setTestResult(null);

    try {
      const response = await fetch('http://localhost:3510/api/v1/settings/gdrive', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          folder_id: folderId || null,
          enabled: enabled,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Ошибка при сохранении');
      }

      const data = await response.json();
      setSettings(data);
      setSuccess('Настройки Google Drive сохранены успешно!');

      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Ошибка при сохранении настроек');
      console.error('Failed to save settings:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleTest = async () => {
    setIsTesting(true);
    setTestResult(null);
    setError('');

    try {
      const response = await fetch('http://localhost:3510/api/v1/settings/gdrive/test', {
        method: 'POST',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || 'Ошибка при проверке подключения');
      }

      setTestResult({
        success: true,
        message: data.message,
      });
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err.message || 'Не удалось проверить подключение',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const hasChanges =
    folderId !== (settings.folder_id || '') || enabled !== settings.enabled;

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
          Google Drive Integration
        </h2>
        <p className="text-gray-400 text-sm">
          Настройка интеграции с Google Drive для сохранения документов
        </p>
      </div>

      {/* Info block */}
      <div className="bg-blue-900/20 border border-blue-700 rounded-lg p-4">
        <div className="flex gap-3">
          <Info className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-blue-200 space-y-2">
            <p className="font-semibold">Как получить Folder ID:</p>
            <ol className="space-y-1 list-decimal list-inside pl-2">
              <li>Откройте нужную папку в Google Drive</li>
              <li>Скопируйте URL из адресной строки браузера</li>
              <li>Вставьте полный URL в поле ниже (ID будет извлечен автоматически)</li>
            </ol>
            <p className="text-xs text-blue-300 italic mt-2">
              Пример URL: https://drive.google.com/drive/u/0/folders/1P3w5NvYKwFTIUJe-_M3dYFzrjtrxQt5a
            </p>
          </div>
        </div>
      </div>

      {/* Error message */}
      {error && (
        <div className="bg-red-900/20 border border-red-700 rounded-lg p-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-400" />
            <p className="text-sm text-red-200">{error}</p>
          </div>
        </div>
      )}

      {/* Success message */}
      {success && (
        <div className="bg-green-900/20 border border-green-700 rounded-lg p-4">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-green-400" />
            <p className="text-sm text-green-200">{success}</p>
          </div>
        </div>
      )}

      {/* Test result */}
      {testResult && (
        <div
          className={`rounded-lg p-4 ${
            testResult.success
              ? 'bg-green-900/20 border border-green-700'
              : 'bg-orange-900/20 border border-orange-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {testResult.success ? (
              <CheckCircle className="w-5 h-5 text-green-400" />
            ) : (
              <AlertCircle className="w-5 h-5 text-orange-400" />
            )}
            <p
              className={`text-sm ${
                testResult.success ? 'text-green-200' : 'text-orange-200'
              }`}
            >
              {testResult.message}
            </p>
          </div>
        </div>
      )}

      <div className="space-y-6">
        {/* Enable/Disable Toggle */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setEnabled(!enabled)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              enabled ? 'bg-blue-600' : 'bg-gray-600'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                enabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
          <label className="text-sm font-medium text-gray-300">
            Включить интеграцию с Google Drive
          </label>
        </div>

        {/* Folder ID Input */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Google Drive Folder URL или ID
          </label>
          <div className="relative">
            <FolderOpen className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
            <input
              type="text"
              value={folderId}
              onChange={(e) => handleFolderIdChange(e.target.value)}
              placeholder="Вставьте URL или ID папки"
              disabled={!enabled || isSaving}
              className="w-full pl-10 pr-4 py-3 bg-gray-800 border border-gray-600 rounded-lg
                         text-white text-sm
                         focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                         disabled:opacity-50 disabled:cursor-not-allowed"
            />
          </div>
          {folderId && (
            <p className="mt-2 text-xs text-gray-500">
              Folder ID: <span className="text-gray-400 font-mono">{folderId}</span>
            </p>
          )}
        </div>

        {/* Current Settings */}
        {settings.enabled && settings.folder_id && (
          <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-gray-300 mb-2">Текущие настройки</h3>
            <div className="space-y-1 text-xs text-gray-400">
              <p>
                Статус: <span className="text-green-400 font-medium">Включено</span>
              </p>
              <p>
                Folder ID: <span className="text-gray-300 font-mono">{settings.folder_id}</span>
              </p>
            </div>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex gap-3">
          <button
            onClick={handleSave}
            disabled={!hasChanges || isSaving || (enabled && !folderId)}
            className={`
              inline-flex items-center gap-2 px-6 py-3 rounded-lg font-semibold text-sm
              transition-all duration-200
              ${
                hasChanges && !isSaving && (!enabled || folderId)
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

          <button
            onClick={handleTest}
            disabled={!settings.enabled || !settings.folder_id || isTesting}
            className={`
              inline-flex items-center gap-2 px-6 py-3 rounded-lg font-semibold text-sm
              transition-all duration-200
              ${
                settings.enabled && settings.folder_id && !isTesting
                  ? 'bg-gray-700 text-white hover:bg-gray-600'
                  : 'bg-gray-800 text-gray-500 cursor-not-allowed'
              }
            `}
          >
            {isTesting ? (
              <>
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                Проверка...
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4" />
                Проверить подключение
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
