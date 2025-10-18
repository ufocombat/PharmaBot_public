// src/components/chat/MessageList.tsx
'use client';

import { useEffect, useRef } from 'react';
import { Message as MessageType } from '@/types';
import Message from './Message';
import QuestionnaireMessage from './QuestionnaireMessage';
import DocumentAnalysisMessage from './DocumentAnalysisMessage';
import TypingIndicator from './TypingIndicator';
import EmptyState from '@/components/common/EmptyState';

interface MessageListProps {
  messages: MessageType[];
  scrollTrigger?: number;
  onUpdateMessages?: (messages: MessageType[]) => void;
  chatId?: string;
  documentId?: string;
}

export default function MessageList({
  messages,
  scrollTrigger,
  onUpdateMessages,
  chatId,
  documentId,
}: MessageListProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when messages change or scrollTrigger is updated
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, scrollTrigger]);

  if (messages.length === 0) {
    return (
      <div className="h-full flex items-center justify-center">
        <EmptyState
          icon="💬"
          title="Нет сообщений"
          description="Начните разговор, написав сообщение ниже"
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col p-4">
      {messages.map((message, index) => {
        // If message has isTyping flag, show typing indicator
        if (message.isTyping) {
          return (
            <TypingIndicator
              key={message.id}
              content={message.content.replace(/^⚙️\s*/, '')}
            />
          );
        }

        // If message has questionnaire data, render QuestionnaireMessage
        if (message.questionnaire_data) {
          return (
            <QuestionnaireMessage
              key={message.id}
              data={message.questionnaire_data}
              chatId={chatId}
              documentId={documentId}
            />
          );
        }

        // If message is document analysis (contains indexing info), render special component
        if (message.role === 'assistant' &&
            (message.content.includes('проиндексирован') ||
             message.content.includes('Анализ содержимого'))) {
          const analysisComponent = (
            <DocumentAnalysisMessage
              content={message.content}
              timestamp={message.created_at}
            />
          );

          // If component returns null (not a valid analysis message), fall back to regular message
          if (analysisComponent) {
            return <div key={message.id}>{analysisComponent}</div>;
          }
        }

        // Otherwise render normal message
        return (
          <Message
            key={message.id}
            message={message}
            allMessages={messages}
            messageIndex={index}
            onUpdateMessages={onUpdateMessages}
          />
        );
      })}
      {/* Invisible element at the end for auto-scroll */}
      <div ref={messagesEndRef} />
    </div>
  );
}
