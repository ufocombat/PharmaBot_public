// src/components/questions/ImportQuestionSetModal.tsx
'use client';

import { useState, useRef, DragEvent } from 'react';
import { X, Upload, FileText, AlertCircle, CheckCircle } from 'lucide-react';
import { ImportedQuestionSet } from '@/lib/exportUtils';

interface ImportQuestionSetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (data: ImportedQuestionSet) => Promise<void>;
}

export default function ImportQuestionSetModal({
  isOpen,
  onClose,
  onImport,
}: ImportQuestionSetModalProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [previewData, setPreviewData] = useState<ImportedQuestionSet | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFile(files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFile(files[0]);
    }
  };

  const handleFile = async (file: File) => {
    setError(null);
    setPreviewData(null);

    // Check file type
    if (!file.name.endsWith('.json')) {
      setError('Пожалуйста, выберите JSON файл');
      return;
    }

    try {
      setIsProcessing(true);
      const text = await file.text();

      // Import and parse
      const { parseQuestionSetJson } = await import('@/lib/exportUtils');
      const data = parseQuestionSetJson(text);

      setPreviewData(data);
    } catch (err: any) {
      setError(err.message || 'Ошибка чтения файла');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleImport = async () => {
    if (!previewData) return;

    try {
      setIsProcessing(true);
      setError(null);
      await onImport(previewData);
      onClose();
      // Reset state
      setPreviewData(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (err: any) {
      setError(err.message || 'Ошибка импорта анкеты');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleClose = () => {
    if (isProcessing) return;
    setPreviewData(null);
    setError(null);
    setIsDragging(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-800 rounded-xl max-w-2xl w-full shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-700">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600 bg-opacity-20 rounded-lg">
              <Upload className="text-blue-500" size={24} />
            </div>
            <h2 className="text-xl font-semibold text-white">
              Импорт анкеты из JSON
            </h2>
          </div>
          <button
            onClick={handleClose}
            disabled={isProcessing}
            className="p-2 text-gray-500 hover:text-gray-300 hover:bg-gray-700 rounded-lg transition-colors disabled:opacity-50"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Error message */}
          {error && (
            <div className="flex items-start gap-3 p-4 bg-red-500 bg-opacity-10 border border-red-500 rounded-lg">
              <AlertCircle className="text-red-500 flex-shrink-0 mt-0.5" size={20} />
              <div className="flex-1 text-sm text-red-400">{error}</div>
            </div>
          )}

          {/* Preview */}
          {previewData && (
            <div className="p-4 bg-gray-900 border border-gray-700 rounded-lg space-y-3">
              <div className="flex items-center gap-2 text-green-500">
                <CheckCircle size={20} />
                <span className="font-medium">Файл успешно проверен</span>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-400">Название анкеты:</span>
                  <span className="text-white font-medium">{previewData.name}</span>
                </div>
                {previewData.description && (
                  <div className="flex justify-between">
                    <span className="text-gray-400">Описание:</span>
                    <span className="text-white">{previewData.description}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-gray-400">Количество вопросов:</span>
                  <span className="text-white font-medium">
                    {previewData.questions.length}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Upload area */}
          {!previewData && (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                isDragging
                  ? 'border-blue-500 bg-blue-500 bg-opacity-10'
                  : 'border-gray-600 hover:border-gray-500'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleFileSelect}
                className="hidden"
              />
              <div className="flex flex-col items-center gap-4">
                <div className="p-4 bg-gray-700 rounded-full">
                  <FileText className="text-gray-400" size={32} />
                </div>
                <div className="space-y-2">
                  <p className="text-white font-medium">
                    Перетащите JSON файл сюда
                  </p>
                  <p className="text-sm text-gray-400">или</p>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isProcessing}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
                  >
                    Выберите файл
                  </button>
                </div>
                <p className="text-xs text-gray-500">
                  Поддерживаются только JSON файлы экспортированные из PharmaBot
                </p>
              </div>
            </div>
          )}

          {/* Processing indicator */}
          {isProcessing && !previewData && (
            <div className="flex items-center justify-center gap-3 text-gray-400">
              <div className="animate-spin rounded-full h-5 w-5 border-2 border-gray-600 border-t-blue-500" />
              <span>Обработка файла...</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-700">
          <button
            onClick={handleClose}
            disabled={isProcessing}
            className="px-4 py-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-lg transition-colors disabled:opacity-50"
          >
            Отмена
          </button>
          <button
            onClick={handleImport}
            disabled={!previewData || isProcessing}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isProcessing ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                Импорт...
              </>
            ) : (
              <>
                <Upload size={16} />
                Импортировать
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
