// src/components/layout/Header.tsx
'use client';

import { useState, useEffect, useRef } from 'react';
import { useChatContext } from '@/context/ChatContext';
import { chatApi } from '@/lib/chatApi';
import { Pencil, Check, X, FileText, Calendar } from 'lucide-react';
import { Chat } from '@/types';

export default function Header() {
  const { currentChatId, loadChats, chats } = useChatContext();
  const [currentChat, setCurrentChat] = useState<Chat | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editedTitle, setEditedTitle] = useState('');
  const [documentName, setDocumentName] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Update current chat when chats list changes (e.g., after rename in sidebar)
  useEffect(() => {
    if (currentChatId && chats.length > 0) {
      const updatedChat = chats.find(c => c.id === currentChatId);
      if (updatedChat && updatedChat.title !== currentChat?.title) {
        setCurrentChat(updatedChat);
        setEditedTitle(updatedChat.title || 'Новый чат');
      }
    }
  }, [chats, currentChatId, currentChat?.title]);

  // Load current chat details
  useEffect(() => {
    const loadChatDetails = async () => {
      if (!currentChatId) {
        setCurrentChat(null);
        setDocumentName(null);
        return;
      }

      try {
        const chat = await chatApi.getChat(currentChatId);
        setCurrentChat(chat);
        setEditedTitle(chat.title || 'Новый чат');

        // Load document name from API if document_id exists
        if (chat.document_id) {
          try {
            const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/documents/${chat.document_id}`);
            if (response.ok) {
              const document = await response.json();
              setDocumentName(document.name);
            }
          } catch (err) {
            console.error('Failed to load document name:', err);
            // Fallback to localStorage
            const storedDocName = localStorage.getItem(`documentName_${currentChatId}`);
            setDocumentName(storedDocName);
          }
        } else {
          // Try localStorage as fallback
          const storedDocName = localStorage.getItem(`documentName_${currentChatId}`);
          setDocumentName(storedDocName);
        }
      } catch (error) {
        console.error('Failed to load chat details:', error);
      }
    };

    loadChatDetails();
  }, [currentChatId]);

  // Focus input when editing starts
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleStartEdit = () => {
    setIsEditing(true);
  };

  const handleSaveEdit = async () => {
    if (!currentChatId || !editedTitle.trim()) {
      setIsEditing(false);
      return;
    }

    try {
      await chatApi.updateChat(currentChatId, { title: editedTitle.trim() });
      await loadChats();
      setCurrentChat(prev => prev ? { ...prev, title: editedTitle.trim() } : null);
      setIsEditing(false);
    } catch (error) {
      console.error('Failed to update chat title:', error);
      alert('Не удалось обновить название чата');
    }
  };

  const handleCancelEdit = () => {
    setEditedTitle(currentChat?.title || 'Новый чат');
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSaveEdit();
    } else if (e.key === 'Escape') {
      handleCancelEdit();
    }
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (!currentChat) {
    return (
      <header className="h-16 bg-gray-800 border-b border-gray-700 flex items-center justify-between px-6">
        <div>
          <h2 className="text-lg font-semibold text-white">Чат</h2>
          <p className="text-sm text-gray-400">Задавайте вопросы о фармацевтических документах</p>
        </div>
      </header>
    );
  }

  return (
    <header className="h-20 bg-gray-800 border-b border-gray-700 flex items-center justify-between px-6">
      <div className="flex-1 min-w-0">
        {/* Title with edit functionality */}
        <div className="flex items-center gap-2 mb-1">
          {isEditing ? (
            <>
              <input
                ref={inputRef}
                type="text"
                value={editedTitle}
                onChange={(e) => setEditedTitle(e.target.value)}
                onKeyDown={handleKeyDown}
                className="text-lg font-semibold text-white bg-gray-700 border border-gray-600 rounded px-2 py-1 focus:outline-none focus:border-blue-500 flex-1 max-w-md"
                maxLength={100}
              />
              <button
                onClick={handleSaveEdit}
                className="p-1.5 text-green-400 hover:bg-gray-700 rounded transition-colors"
                title="Сохранить"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                onClick={handleCancelEdit}
                className="p-1.5 text-red-400 hover:bg-gray-700 rounded transition-colors"
                title="Отменить"
              >
                <X className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <h2 className="text-lg font-semibold text-white truncate">
                {currentChat.title || 'Новый чат'}
              </h2>
              <button
                onClick={handleStartEdit}
                className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded transition-colors"
                title="Редактировать название"
              >
                <Pencil className="w-4 h-4" />
              </button>
            </>
          )}
        </div>

        {/* Metadata */}
        <div className="flex items-center gap-4 text-xs text-gray-400">
          {documentName && (
            <div className="flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              <span className="truncate max-w-xs" title={documentName}>
                {documentName}
              </span>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            <span title={`Создано: ${formatDate(currentChat.created_at)}`}>
              Обновлено: {formatDate(currentChat.updated_at)}
            </span>
          </div>
        </div>
      </div>

      {/* Right side - could add action buttons here in future */}
      <div className="flex items-center gap-2">
        {/* Future: Add export, share, settings buttons */}
      </div>
    </header>
  );
}
