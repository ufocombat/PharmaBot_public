// src/components/settings/PromptEditor.tsx
'use client';

import { useState, useEffect } from 'react';
import { Save, RotateCcw, AlertCircle, CheckCircle2, Info } from 'lucide-react';

interface PromptEditorProps {
  onSave?: () => void;
}

export default function PromptEditor({ onSave }: PromptEditorProps) {
  const [prompt, setPrompt] = useState('');
  const [originalPrompt, setOriginalPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [hasChanges, setHasChanges] = useState(false);

  // Load prompt on mount
  useEffect(() => {
    loadPrompt();
  }, []);

  // Track changes
  useEffect(() => {
    setHasChanges(prompt !== originalPrompt && prompt.length > 0);
  }, [prompt, originalPrompt]);

  const loadPrompt = async () => {
    setIsLoading(true);
    setError('');

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/settings/prompt`);

      if (!response.ok) {
        throw new Error('Не удалось загрузить промпт');
      }

      const data = await response.json();
      setPrompt(data.prompt);
      setOriginalPrompt(data.prompt);
    } catch (err: any) {
      setError(err.message || 'Ошибка загрузки промпта');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    if (!hasChanges) return;

    // Validate placeholders
    if (!prompt.includes('{context}')) {
      setError('Промпт должен содержать плейсхолдер {context}');
      return;
    }

    if (!prompt.includes('{question}')) {
      setError('Промпт должен содержать плейсхолдер {question}');
      return;
    }

    setIsSaving(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/settings/prompt`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ prompt }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Не удалось сохранить промпт');
      }

      const data = await response.json();
      setOriginalPrompt(data.prompt);
      setSuccess('Промпт успешно сохранен');

      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(''), 3000);

      if (onSave) {
        onSave();
      }
    } catch (err: any) {
      setError(err.message || 'Ошибка сохранения промпта');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    if (!confirm('Вы уверены, что хотите сбросить промпт к значению по умолчанию?')) {
      return;
    }

    setIsResetting(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/settings/prompt/reset`, {
        method: 'POST',
      });

      if (!response.ok) {
        throw new Error('Не удалось сбросить промпт');
      }

      const data = await response.json();
      setPrompt(data.prompt);
      setOriginalPrompt(data.prompt);
      setSuccess('Промпт сброшен к значению по умолчанию');

      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Ошибка сброса промпта');
    } finally {
      setIsResetting(false);
    }
  };

  const handleCancel = () => {
    setPrompt(originalPrompt);
    setError('');
    setSuccess('');
  };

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
          Системный промпт
        </h2>
        <p className="text-gray-400 text-sm">
          Настройте шаблон промпта, который используется для формирования запросов к ChatGPT
        </p>
      </div>

      {/* Info block */}
      <div className="bg-blue-900/20 border border-blue-700 rounded-lg p-4">
        <div className="flex gap-3">
          <Info className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-blue-200">
            <p className="font-semibold mb-2">Обязательные плейсхолдеры:</p>
            <ul className="space-y-1">
              <li>
                <code className="bg-blue-900/40 px-2 py-0.5 rounded text-blue-300">{'{context}'}</code>
                {' '}- фрагменты документа, найденные через RAG
              </li>
              <li>
                <code className="bg-blue-900/40 px-2 py-0.5 rounded text-blue-300">{'{question}'}</code>
                {' '}- вопрос пользователя
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Error message */}
      {error && (
        <div className="bg-red-900/20 border border-red-700 rounded-lg p-4">
          <div className="flex gap-3">
            <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
            <p className="text-sm text-red-200">{error}</p>
          </div>
        </div>
      )}

      {/* Success message */}
      {success && (
        <div className="bg-green-900/20 border border-green-700 rounded-lg p-4">
          <div className="flex gap-3">
            <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0" />
            <p className="text-sm text-green-200">{success}</p>
          </div>
        </div>
      )}

      {/* Editor */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-2">
          Шаблон промпта
        </label>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          className="w-full h-96 px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg
                     text-white font-mono text-sm
                     focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                     resize-y"
          placeholder="Введите системный промпт..."
          spellCheck={false}
        />
        <div className="mt-2 text-sm text-gray-400">
          Символов: {prompt.length} / 5000
        </div>
      </div>

      {/* Action buttons */}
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

        <button
          onClick={handleCancel}
          disabled={!hasChanges || isSaving || isResetting}
          className={`
            inline-flex items-center gap-2 px-6 py-3 rounded-lg font-semibold text-sm
            transition-all duration-200
            ${hasChanges && !isSaving && !isResetting
              ? 'bg-gray-700 text-white hover:bg-gray-600'
              : 'bg-gray-800 text-gray-500 cursor-not-allowed'
            }
          `}
        >
          Отменить
        </button>

        <button
          onClick={handleReset}
          disabled={isResetting || isSaving}
          className="
            inline-flex items-center gap-2 px-6 py-3 rounded-lg font-semibold text-sm
            transition-all duration-200
            bg-red-900/40 text-red-300 border border-red-700
            hover:bg-red-900/60 hover:text-red-200
            disabled:opacity-50 disabled:cursor-not-allowed
            ml-auto
          "
        >
          {isResetting ? (
            <>
              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              Сброс...
            </>
          ) : (
            <>
              <RotateCcw className="w-4 h-4" />
              Сбросить к умолчанию
            </>
          )}
        </button>
      </div>
    </div>
  );
}
