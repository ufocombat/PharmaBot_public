// src/components/chat/UserMessage.tsx
'use client';

import { Message } from '@/types';
import { useState, useEffect } from 'react';

interface UserMessageProps {
  message: Message;
}

export default function UserMessage({ message }: UserMessageProps) {
  const [timestamp, setTimestamp] = useState('');

  useEffect(() => {
    setTimestamp(
      new Date(message.created_at).toLocaleTimeString('ru-RU', {
        hour: '2-digit',
        minute: '2-digit'
      })
    );
  }, [message.created_at]);

  const formatFileSize = (bytes: string) => {
    const size = parseInt(bytes);
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / 1024 / 1024).toFixed(1)} MB`;
  };

  const handleFileClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (message.file_name) {
      console.log('File clicked!', message.id);
      console.log('File name:', message.file_name);

      // Use hardcoded URL for now
      const apiUrl = 'http://localhost:3510';
      const fileUrl = `${apiUrl}/api/v1/chat/files/${message.id}`;

      console.log('Opening URL:', fileUrl);

      // Open in new tab
      const newWindow = window.open(fileUrl, '_blank');

      if (newWindow) {
        console.log('Window opened successfully');
      } else {
        console.error('Failed to open window - popup blocker?');
        alert('Не удалось открыть файл. Проверьте блокировщик всплывающих окон.');
      }
    }
  };

  return (
    <div className="flex justify-end mb-4">
      <div className="max-w-[70%]">
        {message.file_name ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={handleFileClick}
              className="flex items-center gap-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg p-3 transition-colors duration-200 border border-blue-500 hover:border-blue-400"
              title="Нажмите для просмотра файла"
            >
              <span className="text-2xl">📄</span>
              <div className="flex-1 text-left">
                <div className="font-medium truncate">{message.file_name}</div>
                {message.file_size && (
                  <span className="text-xs text-blue-200">
                    {formatFileSize(message.file_size)}
                  </span>
                )}
              </div>
            </button>
            {message.content && message.content !== `Прикреплен документ: ${message.file_name}` && (
              <div className="bg-blue-600 text-white rounded-lg px-4 py-3 text-sm">
                <p className="whitespace-pre-wrap">{message.content}</p>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-blue-600 text-white rounded-lg px-4 py-3">
            <p className="whitespace-pre-wrap">{message.content}</p>
          </div>
        )}
        <span className="text-xs text-gray-400 mt-1 block text-right">
          {timestamp}
        </span>
      </div>
    </div>
  );
}