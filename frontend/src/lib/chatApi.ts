// src/lib/chatApi.ts
import api from './api';
import { Chat, Message, MessageRole } from '@/types';

type MessageResponseDTO = Omit<Message, 'created_at' | 'updated_at' | 'isNew'> & {
  created_at: string;
  updated_at: string | null;
};

interface FileUploadResponseDTO {
  user_message: MessageResponseDTO;
  status_message: MessageResponseDTO;
  document_id: string;
  reused_existing: boolean;
}

const normalizeMessage = (msg: MessageResponseDTO): Message => ({
  ...msg,
  created_at: new Date(msg.created_at),
  updated_at: msg.updated_at ? new Date(msg.updated_at) : undefined,
});

export interface CreateChatRequest {
  title?: string;
}

export interface CreateMessageRequest {
  role: MessageRole;
  content: string;
  chat_id: string;
  questionnaire_data?: any;
}

export interface UpdateMessageRequest {
  content: string;
}

export interface UpdateChatRequest {
  title?: string;
  document_id?: string;
}

export const chatApi = {
  // Chat operations
  async createChat(data: CreateChatRequest): Promise<Chat> {
    const response = await api.post<Chat>('/chat', data);
    return {
      ...response.data,
      created_at: new Date(response.data.created_at),
      updated_at: new Date(response.data.updated_at)
    };
  },

  async getChat(chatId: string): Promise<Chat> {
    const response = await api.get<Chat>(`/chat/${chatId}`);
    return {
      ...response.data,
      created_at: new Date(response.data.created_at),
      updated_at: new Date(response.data.updated_at),
      messages: response.data.messages?.map(msg => ({
        ...msg,
        created_at: new Date(msg.created_at),
        updated_at: msg.updated_at ? new Date(msg.updated_at) : undefined
      }))
    };
  },

  async listChats(skip = 0, limit = 100): Promise<Chat[]> {
    const response = await api.get<Chat[]>('/chat', {
      params: { skip, limit }
    });
    return response.data.map(chat => ({
      ...chat,
      created_at: new Date(chat.created_at),
      updated_at: new Date(chat.updated_at)
    }));
  },

  async updateChat(chatId: string, data: UpdateChatRequest): Promise<Chat> {
    const response = await api.patch<Chat>(`/chat/${chatId}`, data);
    return {
      ...response.data,
      created_at: new Date(response.data.created_at),
      updated_at: new Date(response.data.updated_at)
    };
  },

  async deleteChat(chatId: string): Promise<void> {
    await api.delete(`/chat/${chatId}`);
  },

  // Message operations
  async getMessages(chatId: string): Promise<Message[]> {
    const response = await api.get<Message[]>(`/chat/${chatId}/messages`);
    return response.data.map(msg => ({
      ...msg,
      created_at: new Date(msg.created_at),
      updated_at: msg.updated_at ? new Date(msg.updated_at) : undefined
    }));
  },

  async createMessage(chatId: string, data: Omit<CreateMessageRequest, 'chat_id'>): Promise<Message> {
    const response = await api.post<Message>(`/chat/${chatId}/messages`, {
      ...data,
      chat_id: chatId
    });
    return {
      ...response.data,
      created_at: new Date(response.data.created_at),
      updated_at: response.data.updated_at ? new Date(response.data.updated_at) : undefined
    };
  },

  async updateMessage(messageId: string, data: UpdateMessageRequest): Promise<Message> {
    const response = await api.patch<Message>(`/chat/messages/${messageId}`, data);
    return {
      ...response.data,
      created_at: new Date(response.data.created_at),
      updated_at: response.data.updated_at ? new Date(response.data.updated_at) : undefined
    };
  },

  async deleteMessage(messageId: string): Promise<void> {
    await api.delete(`/chat/messages/${messageId}`);
  },

  async clearChatMessages(chatId: string): Promise<void> {
    await api.delete(`/chat/${chatId}/messages`);
  },

  async clearAllChats(): Promise<void> {
    await api.delete('/chat/clear-all');
  },

  async uploadFile(chatId: string, file: File): Promise<{
    userMessage: Message;
    statusMessage: Message;
    documentId: string;
    reusedExisting: boolean;
  }> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await api.post<FileUploadResponseDTO>(`/chat/${chatId}/upload`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    return {
      userMessage: normalizeMessage(response.data.user_message),
      statusMessage: normalizeMessage(response.data.status_message),
      documentId: response.data.document_id,
      reusedExisting: response.data.reused_existing,
    };
  }
};
