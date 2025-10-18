// src/components/chat/ChatInput.tsx
'use client';

import { useState, useRef } from 'react';
import Button from '@/components/ui/Button';

interface ChatInputProps {
  onSend?: (message: string) => void;
  onFileUpload?: (file: File) => void;
  disabled?: boolean;
  placeholder?: string;
}

export default function ChatInput({
  onSend,
  onFileUpload,
  disabled = false,
  placeholder
}: ChatInputProps) {
  const [message, setMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSend = () => {
    if (message.trim() && onSend) {
      onSend(message);
      setMessage('');
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onFileUpload) {
      // Check if it's a PDF
      if (file.type === 'application/pdf') {
        onFileUpload(file);
      } else {
        alert('Пожалуйста, выберите PDF файл');
      }
    }
    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="border-t border-gray-700 bg-gray-800 p-4">
      <div className="flex gap-2">
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder={placeholder || (disabled ? "Ожидание завершения операции..." : "Введите ваше сообщение...")}
          disabled={disabled}
          className="flex-1 bg-gray-700 text-white rounded-lg px-4 py-3 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-500 disabled:opacity-50 disabled:cursor-not-allowed"
          rows={3}
        />
        <div className="flex flex-col gap-2">
          <Button
            onClick={handleSend}
            disabled={disabled || !message.trim()}
            className="px-6"
          >
            Отправить
          </Button>
          <button
            onClick={handleFileClick}
            disabled={disabled}
            className="px-4 py-2 bg-gray-700 text-gray-400 rounded-lg hover:bg-gray-600 hover:text-white transition-colors text-sm disabled:opacity-50 disabled:cursor-not-allowed"
            title="Прикрепить PDF файл"
          >
            📎
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>
    </div>
  );
}
