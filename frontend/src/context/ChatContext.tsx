// src/context/ChatContext.tsx
'use client';

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { Chat } from '@/types';
import { chatApi } from '@/lib/chatApi';

interface ChatContextType {
  currentChatId: string | null;
  setCurrentChatId: (id: string | null) => void;
  createNewChat: () => void;
  switchToChat: (chatId: string) => void;
  deleteChat: (chatId: string) => Promise<void>;
  chats: Chat[];
  loadChats: () => Promise<void>;
  refreshChats: () => Promise<void>;
  isLoadingChats: boolean;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [chats, setChats] = useState<Chat[]>([]);
  const [isLoadingChats, setIsLoadingChats] = useState(false);

  // Load all chats
  const loadChats = useCallback(async () => {
    try {
      setIsLoadingChats(true);
      const loadedChats = await chatApi.listChats();
      // Sort by updated_at descending (newest first)
      const sortedChats = loadedChats.sort((a, b) => 
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      );
      setChats(sortedChats);
    } catch (error) {
      console.error('Failed to load chats:', error);
    } finally {
      setIsLoadingChats(false);
    }
  }, []);

  // Load chats on mount
  useEffect(() => {
    loadChats();
  }, [loadChats]);

  const createNewChat = useCallback(() => {
    // Clear current chat ID to trigger new chat creation
    setCurrentChatId(null);
    localStorage.removeItem('currentChatId');
  }, []);

  const switchToChat = useCallback((chatId: string) => {
    setCurrentChatId(chatId);
    localStorage.setItem('currentChatId', chatId);
  }, []);

  const deleteChat = useCallback(async (chatId: string) => {
    // Optimistic update - remove from UI immediately
    const remainingChats = chats.filter(chat => chat.id !== chatId);
    setChats(remainingChats);

    // If deleted chat was current, switch to another chat
    if (currentChatId === chatId) {
      if (remainingChats.length > 0) {
        // Switch to the most recently updated chat (first in sorted list)
        const nextChat = remainingChats[0];
        setCurrentChatId(nextChat.id);
        localStorage.setItem('currentChatId', nextChat.id);
      } else {
        // No chats left, clear current chat
        setCurrentChatId(null);
        localStorage.removeItem('currentChatId');
      }
    }

    // Send delete request to backend in background
    try {
      await chatApi.deleteChat(chatId);
    } catch (error) {
      console.error('Failed to delete chat:', error);
      // On error, reload to restore correct state
      await loadChats();
      throw error;
    }
  }, [currentChatId, chats, loadChats]);

  return (
    <ChatContext.Provider value={{
      currentChatId,
      setCurrentChatId,
      createNewChat,
      switchToChat,
      deleteChat,
      chats,
      loadChats,
      refreshChats: loadChats,
      isLoadingChats
    }}>
      {children}
    </ChatContext.Provider>
  );
}

export function useChatContext() {
  const context = useContext(ChatContext);
  if (context === undefined) {
    throw new Error('useChatContext must be used within a ChatProvider');
  }
  return context;
}
