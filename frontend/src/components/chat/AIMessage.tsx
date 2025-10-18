// src/components/chat/AIMessage.tsx
'use client';

import { Message } from '@/types';
import { useState, useEffect } from 'react';
import { Settings, Bot } from 'lucide-react';
import MessageActionPanel, { createActionButton } from './MessageActionPanel';
import {
  shouldShowAddToQuestionnaireButton,
  findLastCompletedQuestionnaire,
  extractUserQuestion,
  isQuestionDuplicate,
} from '@/lib/questionnaireUtils';
import { questionnaireApi } from '@/lib/questionnaireApi';
import { useToast } from '@/context/ToastContext';

interface AIMessageProps {
  message: Message;
  isNewMessage?: boolean; // Flag to indicate if this is a new message (show animation)
  allMessages?: Message[]; // All messages in chat for context
  messageIndex?: number; // Index of this message in the list
  onUpdateMessages?: (messages: Message[]) => void; // Callback to update messages
}

export default function AIMessage({
  message,
  isNewMessage = false,
  allMessages = [],
  messageIndex = -1,
  onUpdateMessages,
}: AIMessageProps) {
  const [timestamp, setTimestamp] = useState('');
  const [displayedContent, setDisplayedContent] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [showButton, setShowButton] = useState(false);
  const { showSuccess, showError, showWarning } = useToast();

  useEffect(() => {
    setTimestamp(
      new Date(message.created_at).toLocaleTimeString('ru-RU', {
        hour: '2-digit',
        minute: '2-digit'
      })
    );
  }, [message.created_at]);

  // Typewriter effect - only for NEW messages
  useEffect(() => {
    // If not a new message, show content immediately without animation
    if (!isNewMessage) {
      setDisplayedContent(message.content);
      setIsTyping(false);
      return;
    }

    // For new messages, show typewriter effect
    setDisplayedContent('');
    setIsTyping(true);

    let currentIndex = 0;
    const content = message.content;

    // Faster speed for structured messages, slower for regular text
    const isStructured = content.includes('**') && (content.startsWith('✅') || content.startsWith('⚙️'));
    const typingSpeed = isStructured ? 15 : 30; // 15ms for structured, 30ms for regular

    const interval = setInterval(() => {
      if (currentIndex <= content.length) {
        setDisplayedContent(content.slice(0, currentIndex));
        currentIndex++;
      } else {
        setIsTyping(false);
        clearInterval(interval);
      }
    }, typingSpeed);

    return () => clearInterval(interval);
  }, [message.content, isNewMessage]);

  // Check if button should be shown based on business logic
  const shouldShowButton =
    allMessages.length > 0 &&
    messageIndex >= 0 &&
    shouldShowAddToQuestionnaireButton(message, allMessages, messageIndex);

  // Show button after typing animation completes
  useEffect(() => {
    console.log('🔵 [Button] Logic check:', {
      messageId: message.id,
      isTyping,
      shouldShowButton,
      isNewMessage
    });

    // Don't show button if business logic says no
    if (!shouldShowButton) {
      setShowButton(false);
      return;
    }

    // For old messages, show immediately
    if (!isNewMessage) {
      console.log('🔵 [Button] Old message - showing immediately');
      setShowButton(true);
      return;
    }

    // For new messages, wait until typing is done
    if (!isTyping) {
      console.log('🔵 [Button] New message, typing done - showing after delay');
      const timer = setTimeout(() => {
        console.log('🔵 [Button] ✅ SHOWING BUTTON NOW');
        setShowButton(true);
      }, 300);

      return () => clearTimeout(timer);
    } else {
      console.log('🔵 [Button] Still typing - hiding button');
      setShowButton(false);
    }
  }, [isTyping, isNewMessage, shouldShowButton, message.id]);

  // Log when button visibility changes
  useEffect(() => {
    if (showButton) {
      console.log('🎨 [Button] Button is NOW VISIBLE for message:', message.id);
    } else {
      console.log('🚫 [Button] Button is HIDDEN for message:', message.id);
    }
  }, [showButton, message.id]);

  // Check if this is an indexing/system message (starts with ⚙️, ✅, ❌, 📋)
  const isIndexing = message.content.startsWith('⚙️');
  const isCompleted = message.content.startsWith('✅');
  const isError = message.content.startsWith('❌');
  const isQuestionnaire = message.content.startsWith('📋');
  const isSystemMessage = isIndexing || isCompleted || isError || isQuestionnaire;

  // Parse structured data from message content
  const parseStructuredData = (content: string) => {
    const lines = content.split('\n');
    const data: { [key: string]: string } = {};
    let title = '';

    lines.forEach((line, idx) => {
      if (idx === 0) {
        // First line is title
        title = line.replace(/^[⚙️✅❌]\s*/, '').replace(/\*\*/g, '');
      } else if (line.includes('**') && line.includes(':')) {
        // Parse key-value pairs like "**Файл:** РЕМАНТАДИН.pdf"
        const match = line.match(/\*\*(.+?):\*\*\s*(.+)/);
        if (match) {
          const key = match[1].trim();
          const value = match[2].trim();
          data[key] = value;
        }
      }
    });

    return { title, data };
  };

  const renderContent = () => {
    // Use displayed content for typewriter effect on ALL messages
    const displayContent = displayedContent || message.content;

    // Check if this is a structured indexing message
    if ((isCompleted || isIndexing) && message.content.includes('**') && message.content.includes(':')) {
      const { title, data } = parseStructuredData(displayContent);

      console.log('Parsing structured data:', {
        displayContent: displayContent.substring(0, 100),
        title,
        data,
        dataKeys: Object.keys(data)
      });

      // Only render as cards if we have data
      if (Object.keys(data).length > 0) {
        return (
          <div className="flex-1">
            {/* Title */}
            <div className="font-semibold text-base mb-3">
              {title}
              {isTyping && <span className="animate-pulse ml-1">▊</span>}
            </div>

            {/* Data cards */}
            <div className="space-y-2">
              {Object.entries(data).map(([key, value]) => (
                <div
                  key={key}
                  className="bg-gray-800/60 border border-gray-600 rounded px-3 py-2 flex items-center justify-between"
                >
                  <span className="text-gray-300 text-sm">{key}</span>
                  <span className="text-white font-medium text-sm">{value}</span>
                </div>
              ))}
            </div>
          </div>
        );
      }
    }

    // Regular message rendering with typewriter effect
    return (
      <div className="flex-1">
        {displayContent.split('\n').map((line, idx) => {
          const cleanLine = idx === 0 ? line.replace(/^[⚙️✅❌]\s*/, '') : line;
          const parts = cleanLine.split(/(\*\*[^*]+\*\*)/g);
          return (
            <p key={idx} className={idx > 0 ? 'mt-1' : ''}>
              {parts.map((part, i) => {
                if (part.startsWith('**') && part.endsWith('**')) {
                  return <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>;
                }
                return <span key={i}>{part}</span>;
              })}
            </p>
          );
        })}
        {isTyping && <span className="animate-pulse">▊</span>}
      </div>
    );
  };

  // Handle adding to questionnaire using dedicated API
  const handleAddToQuestionnaire = async () => {
    console.log('🔵 [AddToQuestionnaire] Starting...');

    if (allMessages.length === 0) {
      console.error('❌ [ERROR] Empty messages array');
      showError('Невозможно добавить вопрос в анкету');
      return;
    }

    // Check if questionnaire exists
    const lastQuestionnaire = findLastCompletedQuestionnaire(allMessages);
    if (!lastQuestionnaire) {
      console.error('❌ [ERROR] No completed questionnaire found');
      showError('Не найдена завершенная анкета');
      return;
    }

    // Extract user question
    const userQuestion = extractUserQuestion(allMessages, messageIndex);
    if (!userQuestion) {
      console.error('❌ [ERROR] Could not extract user question');
      showError('Не удалось определить вопрос');
      return;
    }

    // Check for duplicates
    if (isQuestionDuplicate(lastQuestionnaire.data, userQuestion)) {
      console.warn('⚠️ [WARN] Question already exists in questionnaire');
      showWarning('Этот вопрос уже есть в анкете');
      return;
    }

    try {
      console.log('🔵 [API] Calling /questionnaire/add-question');
      console.log('🔵 [API] Question:', userQuestion);
      console.log('🔵 [API] Answer:', message.content.substring(0, 100));

      // Call API to add question
      const response = await questionnaireApi.addQuestionToQuestionnaire({
        chatId: message.chat_id,
        questionText: userQuestion,
        answerText: message.content
      });

      console.log('✅ [API] Response:', response);

      if (response.success) {
        showSuccess(
          `Вопрос добавлен в анкету "${response.data.questionnaire_name}"`
        );

        // Reload page to update questionnaire display
        if (onUpdateMessages) {
          // Trigger re-fetch of messages to get updated questionnaire
          window.location.reload();
        }
      } else {
        showError('Не удалось добавить вопрос в анкету');
      }
    } catch (error: any) {
      console.error('❌ [ERROR] Failed to add question:', error);

      // Handle specific error messages from backend
      if (error.response?.data?.detail) {
        const detail = error.response.data.detail;
        if (typeof detail === 'object' && detail.message) {
          showError(detail.message);
        } else {
          showError(String(detail));
        }
      } else {
        showError('Ошибка при добавлении вопроса в анкету');
      }
    }
  };

  // Handle copy action
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      showSuccess('Ответ скопирован в буфер обмена');
    } catch (error) {
      console.error('Failed to copy:', error);
      showError('Не удалось скопировать текст');
    }
  };

  // Handle share action
  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          text: message.content,
          title: 'PharmaBot - Ответ',
        });
      } catch (error) {
        console.error('Failed to share:', error);
      }
    } else {
      // Fallback: copy to clipboard
      await handleCopy();
      showSuccess('Функция "Поделиться" недоступна. Текст скопирован в буфер обмена.');
    }
  };

  // Prepare action buttons (order: Copy → Add to Questionnaire → Share)
  const actionButtons = [
    // Copy button (always visible)
    createActionButton('copy', 'copy', handleCopy, { variant: 'secondary' }),

    // Add to questionnaire button (always visible and enabled)
    createActionButton('add-to-questionnaire', 'add', handleAddToQuestionnaire, {
      variant: 'primary',
      disabled: false, // Always enabled - validation inside handler
      tooltip: 'Добавить в анкету'
    }),

    // Share button (always visible)
    createActionButton('share', 'share', handleShare, { variant: 'secondary' }),
  ];

  return (
    <div className="flex justify-start mb-4">
      <div className="max-w-[70%]">
        <div className="flex items-start gap-2">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
            isIndexing ? 'bg-blue-600' : isCompleted ? 'bg-green-600' : isError ? 'bg-red-600' : 'bg-green-600'
          }`}>
            {isIndexing ? (
              <Settings className="w-5 h-5 text-white animate-spin" />
            ) : isError ? (
              <span className="text-white text-lg">✕</span>
            ) : (
              <Bot className="w-5 h-5 text-white" />
            )}
          </div>
          <div className="flex-1">
            <div className={`rounded-lg px-4 py-3 ${
              isIndexing ? 'bg-blue-900/40 border border-blue-700' :
              isCompleted ? 'bg-green-900/40 border border-green-700' :
              isError ? 'bg-red-900/40 border border-red-700' :
              'bg-gray-700'
            } text-white`}>
              <div className="flex items-start gap-2">
                {isIndexing && <Settings className="w-4 h-4 mt-1 text-blue-400 animate-spin flex-shrink-0" />}
                {renderContent()}
              </div>
              <span className="text-xs text-gray-400 mt-2 block">
                {timestamp}
              </span>
            </div>
            {/* Show action panel only for regular AI responses, not for system messages */}
            {!isSystemMessage && (
              <MessageActionPanel
                visible={!isTyping}
                actions={actionButtons}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
