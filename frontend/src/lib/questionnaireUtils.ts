// src/lib/questionnaireUtils.ts
/**
 * Utilities for working with questionnaires in chat
 */

import { Message, QuestionnaireData, QuestionnaireQuestion } from '@/types/chat';

/**
 * Find the last completed questionnaire in chat messages
 */
export function findLastCompletedQuestionnaire(messages: Message[]): {
  message: Message;
  data: QuestionnaireData;
} | null {
  // Iterate from newest to oldest
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i];
    if (message.questionnaire_data && message.role === 'assistant') {
      return {
        message,
        data: message.questionnaire_data,
      };
    }
  }
  return null;
}

/**
 * Extract user question from message history
 * Looks for the last user message before the bot response
 */
export function extractUserQuestion(
  messages: Message[],
  botMessageIndex: number
): string {
  // Look backwards for user messages
  for (let i = botMessageIndex - 1; i >= 0; i--) {
    const message = messages[i];
    if (message.role === 'user') {
      const text = message.content.trim();

      // Check if it looks like a question
      if (
        text.includes('?') ||
        /^(что|как|где|когда|почему|зачем|какой|какая|какие|можно|расскажи|объясни)/i.test(text)
      ) {
        return text;
      }

      // Return as question even if not explicitly a question
      return text.endsWith('?') ? text : `${text}`;
    }
  }

  return 'Дополнительный вопрос';
}

/**
 * Check if a message should show "Add to questionnaire" button
 */
export function shouldShowAddToQuestionnaireButton(
  message: Message,
  allMessages: Message[],
  messageIndex: number
): boolean {
  console.log('🔍 [shouldShow] Checking message:', {
    messageId: message.id,
    role: message.role,
    contentLength: message.content.length,
    messageIndex
  });

  // Must be assistant message
  if (message.role !== 'assistant') {
    console.log('❌ [shouldShow] Not assistant message');
    return false;
  }

  // Must not be from questionnaire process itself
  if (message.questionnaire_data) {
    console.log('❌ [shouldShow] Has questionnaire_data');
    return false;
  }

  // Must not be indexing/system message
  if (
    message.content.startsWith('⚙️') ||
    message.content.startsWith('✅') ||
    message.content.startsWith('❌')
  ) {
    console.log('❌ [shouldShow] Is system message');
    return false;
  }

  // Must have a completed questionnaire in chat
  const lastQuestionnaire = findLastCompletedQuestionnaire(allMessages);
  if (!lastQuestionnaire) {
    console.log('❌ [shouldShow] No completed questionnaire found');
    return false;
  }
  console.log('✅ [shouldShow] Found questionnaire:', lastQuestionnaire.message.id);

  // Message should be after the questionnaire completion
  const questionnaireIndex = allMessages.findIndex(
    (m) => m.id === lastQuestionnaire.message.id
  );
  if (messageIndex <= questionnaireIndex) {
    console.log('❌ [shouldShow] Message before questionnaire', { messageIndex, questionnaireIndex });
    return false;
  }
  console.log('✅ [shouldShow] Message after questionnaire');

  // Answer should be substantive (at least 50 characters)
  if (message.content.length < 50) {
    console.log('❌ [shouldShow] Content too short:', message.content.length);
    return false;
  }
  console.log('✅ [shouldShow] Content length OK');

  // Should have a user question before it
  const userQuestion = extractUserQuestion(allMessages, messageIndex);
  if (!userQuestion || userQuestion === 'Дополнительный вопрос') {
    console.log('❌ [shouldShow] No user question or default question:', userQuestion);
    return false;
  }
  console.log('✅ [shouldShow] Has user question:', userQuestion);

  console.log('✅ [shouldShow] ALL CHECKS PASSED - SHOULD SHOW BUTTON');
  return true;
}

/**
 * Add a question to questionnaire data
 */
export function addQuestionToQuestionnaire(
  questionnaireData: QuestionnaireData,
  question: string,
  answer: string
): QuestionnaireData {
  const currentQuestionCount = questionnaireData.questions.length;

  // Create new question
  const newQuestion: QuestionnaireQuestion = {
    id: `chat-q-${Date.now()}`,
    title: question,
    prompt: question,
    addedFromChat: true,
    chatTimestamp: new Date().toISOString(),
  };

  // Create updated questionnaire data
  const updatedData: QuestionnaireData = {
    ...questionnaireData,
    questions: [...questionnaireData.questions, newQuestion],
    answers: {
      ...questionnaireData.answers,
      [currentQuestionCount]: answer,
    },
  };

  return updatedData;
}

/**
 * Count questions added from chat
 */
export function countChatAddedQuestions(
  questionnaireData: QuestionnaireData
): number {
  return questionnaireData.questions.filter((q) => q.addedFromChat).length;
}

/**
 * Check if question already exists in questionnaire
 */
export function isQuestionDuplicate(
  questionnaireData: QuestionnaireData,
  question: string
): boolean {
  const normalizedQuestion = question.toLowerCase().trim().replace(/\?/g, '');

  return questionnaireData.questions.some((q) => {
    const normalizedExisting = q.title.toLowerCase().trim().replace(/\?/g, '');
    return normalizedExisting === normalizedQuestion;
  });
}

/**
 * Update questionnaire in message list
 */
export function updateQuestionnaireInMessages(
  messages: Message[],
  updatedQuestionnaire: QuestionnaireData
): {
  messages: Message[];
  messageId: string | null;
} {
  // Find the LAST questionnaire message (iterate backwards)
  let lastQuestionnaireIndex = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].questionnaire_data && messages[i].role === 'assistant') {
      lastQuestionnaireIndex = i;
      break;
    }
  }

  if (lastQuestionnaireIndex === -1) {
    return { messages, messageId: null };
  }

  const updatedMessages = [...messages];

  // Create completely new message object to force re-render
  updatedMessages[lastQuestionnaireIndex] = {
    ...updatedMessages[lastQuestionnaireIndex],
    questionnaire_data: { ...updatedQuestionnaire },
    // Add timestamp to force React to recognize the change
    updated_at: new Date(),
  };

  return {
    messages: updatedMessages,
    messageId: updatedMessages[lastQuestionnaireIndex].id,
  };
}
