// src/components/chat/Message.tsx
import { Message as MessageType } from '@/types';
import UserMessage from './UserMessage';
import AIMessage from './AIMessage';

interface MessageProps {
  message: MessageType;
  allMessages?: MessageType[];
  messageIndex?: number;
  onUpdateMessages?: (messages: MessageType[]) => void;
}

export default function Message({
  message,
  allMessages,
  messageIndex,
  onUpdateMessages,
}: MessageProps) {
  // Don't render messages with questionnaire_data - they're rendered by QuestionnaireMessage
  if (message.questionnaire_data) {
    return null;
  }

  if (message.role === 'user') {
    return <UserMessage message={message} />;
  }

  return (
    <AIMessage
      message={message}
      isNewMessage={message.isNew}
      allMessages={allMessages}
      messageIndex={messageIndex}
      onUpdateMessages={onUpdateMessages}
    />
  );
}
