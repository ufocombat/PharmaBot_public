// src/components/chat/ChatList.tsx
'use client';

import { useChatContext } from '@/context/ChatContext';
import { formatDistanceToNow } from 'date-fns';
import { ru } from 'date-fns/locale';
import { useState } from 'react';
import Image from 'next/image';

export default function ChatList() {
  const { chats, currentChatId, switchToChat, deleteChat, isLoadingChats } = useChatContext();
  const [hoveredChatId, setHoveredChatId] = useState<string | null>(null);

  if (isLoadingChats) {
    return (
      <div className="text-sm text-gray-500 italic">
        Загрузка...
      </div>
    );
  }

  if (chats.length === 0) {
    return (
      <div className="text-sm text-gray-500 italic">
        Нет чатов
      </div>
    );
  }

  const handleDelete = async (e: React.MouseEvent, chatId: string) => {
    e.stopPropagation();

    // Send delete request to backend (optimistic - no confirmation, no reload)
    try {
      await deleteChat(chatId);
    } catch (error) {
      console.error('Failed to delete chat:', error);
    }
  };

  return (
    <div className="space-y-1">
      {chats.map((chat) => {
        const isActive = chat.id === currentChatId;
        const isHovered = hoveredChatId === chat.id;
        const timeAgo = formatDistanceToNow(new Date(chat.updated_at), {
          addSuffix: true,
          locale: ru
        });

        return (
          <div
            key={chat.id}
            className="relative"
            onMouseEnter={() => setHoveredChatId(chat.id)}
            onMouseLeave={() => setHoveredChatId(null)}
          >
            <button
              onClick={() => switchToChat(chat.id)}
              className={
                'w-full text-left px-3 py-2 rounded-lg transition-colors ' +
                (isActive
                  ? 'bg-gray-700 text-white'
                  : 'text-gray-300 hover:bg-gray-700/50 hover:text-white')
              }
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">
                    {chat.title || 'Новый чат'}
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    {timeAgo}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {isHovered && (
                    <button
                      onClick={(e) => handleDelete(e, chat.id)}
                      className="flex-shrink-0 p-1 hover:bg-red-600/20 rounded transition-colors"
                      title="Удалить чат"
                    >
                      <Image
                        src="/images/delete32.svg"
                        alt="Delete"
                        width={20}
                        height={20}
                        className="opacity-70 hover:opacity-100"
                      />
                    </button>
                  )}
                  {isActive && !isHovered && (
                    <div className="flex-shrink-0 w-2 h-2 bg-blue-500 rounded-full" />
                  )}
                </div>
              </div>
            </button>
          </div>
        );
      })}
    </div>
  );
}
