// src/lib/messageApi.ts
/**
 * API client for message operations
 */

import api from './api';
import { QuestionnaireData } from '@/types/chat';

export interface UpdateMessageRequest {
  content?: string;
  questionnaire_data?: QuestionnaireData;
}

/**
 * Update a message (content or questionnaire data)
 */
export async function updateMessage(
  messageId: string,
  data: UpdateMessageRequest
): Promise<void> {
  try {
    console.log('🟡 [API] updateMessage вызван');
    console.log('🟡 [API] messageId:', messageId);
    console.log('🟡 [API] data:', data);
    console.log('🟡 [API] URL:', `/chat/messages/${messageId}`);

    const response = await api.patch(`/chat/messages/${messageId}`, data);

    console.log('✅ [API] Ответ получен');
    console.log('✅ [API] Status:', response.status);
    console.log('✅ [API] Response data:', response.data);

    return response.data;
  } catch (error: any) {
    console.error('❌ [API] Ошибка при обновлении сообщения');
    console.error('❌ [API] Error object:', error);
    console.error('❌ [API] Error response:', error?.response);
    console.error('❌ [API] Error status:', error?.response?.status);
    console.error('❌ [API] Error data:', error?.response?.data);
    throw error;
  }
}

/**
 * Update questionnaire data in a message
 */
export async function updateQuestionnaireInMessage(
  messageId: string,
  questionnaireData: QuestionnaireData
): Promise<void> {
  return updateMessage(messageId, { questionnaire_data: questionnaireData });
}
