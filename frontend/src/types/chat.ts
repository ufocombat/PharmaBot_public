// src/types/chat.ts
export type MessageRole = 'user' | 'assistant';

export interface QuestionnaireQuestion {
  id: string;
  title: string;
  prompt: string;
  addedFromChat?: boolean; // Добавлен ли вопрос из чата
  chatTimestamp?: string; // Время добавления из чата
}

export interface QuestionnaireData {
  type: 'questionnaire';
  questionSetId: string;
  questionnaireName: string;
  questions: Array<QuestionnaireQuestion>;
  answers: Record<number, string>;
  completedAt: string;
}

export interface Message {
  id: string;
  chat_id: string;
  role: MessageRole;
  content: string;
  file_name?: string;
  file_path?: string;
  file_type?: string;
  file_size?: string;
  document_id?: string; // ID документа (если загружен файл)
  created_at: Date;
  updated_at?: Date;
  isNew?: boolean; // Flag for typewriter animation
  isTyping?: boolean; // Flag for typing indicator animation
  questionnaire_data?: QuestionnaireData; // Данные анкеты (если это сообщение с анкетой)
}

export interface Chat {
  id: string;
  title?: string;
  document_id?: string; // ID привязанного документа
  created_at: Date;
  updated_at: Date;
  messages?: Message[];
}
