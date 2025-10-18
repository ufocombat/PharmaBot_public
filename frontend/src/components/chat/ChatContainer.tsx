// src/components/chat/ChatContainer.tsx
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Message } from '@/types';
import MessageList from './MessageList';
import ChatInput from './ChatInput';
import ActionButtons from './ActionButtons';
import QuestionnaireTable from './QuestionnaireTable';
import { chatApi } from '@/lib/chatApi';
import { questionnaireApi } from '@/lib/questionnaireApi';
import { useChatContext } from '@/context/ChatContext';
import { useChatEvents } from '@/hooks/useChatEvents';
import { useDocumentIndexing } from '@/hooks/useDocumentIndexing';

const sortByCreatedAt = (a: Message, b: Message) =>
  new Date(a.created_at).getTime() - new Date(b.created_at).getTime();

const formatFileSize = (bytes: number): string => {
  if (bytes === 0) {
    return '0 Б';
  }

  const units = ['Б', 'КБ', 'МБ', 'ГБ'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exponent);
  return `${value.toFixed(value >= 10 || exponent === 0 ? 0 : 1)} ${units[exponent]}`;
};

interface DocumentAnalysis {
  drugName: string | null;
  activeSubstance: string | null;
  pharmacologyGroup: string | null;
  dosageForm: string | null;
  indication: string | null;
}

interface AnalysisResult {
  success: boolean;
  analysis?: DocumentAnalysis;
  error?: string;
}

const createAnalysisMessage = (result: AnalysisResult, documentName: string): string => {
  if (!result.success || !result.analysis) {
    return `⚠️ Не удалось проанализировать документ "${documentName}"\n\n${result.error || 'Неизвестная ошибка'}`;
  }

  const analysis = result.analysis;

  let message = `📊 **Анализ документа: ${documentName}**\n\n`;

  // Main information section
  message += '### Основная информация\n\n';

  if (analysis.drugName) {
    message += `**Препарат:** ${analysis.drugName}\n\n`;
  }

  if (analysis.activeSubstance) {
    message += `**Действующее вещество:** ${analysis.activeSubstance}\n\n`;
  }

  if (analysis.pharmacologyGroup) {
    message += `**Фармакологическая группа:** ${analysis.pharmacologyGroup}\n\n`;
  }

  if (analysis.dosageForm) {
    message += `**Форма выпуска:** ${analysis.dosageForm}\n\n`;
  }

  if (analysis.indication) {
    message += `**Показания к применению:** ${analysis.indication}\n\n`;
  }

  // Check if any data was found
  const hasData = analysis.drugName || analysis.activeSubstance || analysis.pharmacologyGroup ||
                  analysis.dosageForm || analysis.indication;

  if (!hasData) {
    message += '_Информация не найдена или документ имеет нестандартный формат_\n\n';
  }

  return message;
};

export default function ChatContainer() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentDocumentId, setCurrentDocumentId] = useState<string | null>(null);
  const [currentDocumentName, setCurrentDocumentName] = useState<string | null>(null);
  const [shouldAnalyzeDocument, setShouldAnalyzeDocument] = useState<boolean>(false);
  const [wasDocumentReused, setWasDocumentReused] = useState<boolean>(false);
  const { currentChatId, setCurrentChatId, loadChats } = useChatContext();
  const scrollTriggerRef = useRef(0);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  // Questionnaire state
  const [questionnaireState, setQuestionnaireState] = useState<{
    isActive: boolean;
    questionnaireName: string;
    questions: Array<{ id: string; title: string; prompt: string }>;
    answers: Record<number, string>;
    currentQuestionIndex: number;
    isCompleted: boolean;
  }>({
    isActive: false,
    questionnaireName: '',
    questions: [],
    answers: {},
    currentQuestionIndex: -1,
    isCompleted: false
  });

  // Track document indexing status
  const { status: indexingStatus, fragmentCount } = useDocumentIndexing({
    documentId: currentDocumentId,
    enabled: !!currentDocumentId
  });

  // Load document name when document ID changes
  useEffect(() => {
    if (currentDocumentId && !currentDocumentName) {
      const loadDocumentName = async () => {
        try {
          const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/documents/${currentDocumentId}`);
          if (response.ok) {
            const document = await response.json();
            setCurrentDocumentName(document.name);
            // Save to localStorage
            if (chatId) {
              localStorage.setItem(`documentName_${chatId}`, document.name);
            }
          }
        } catch (error) {
          console.error('Failed to load document name:', error);
        }
      };
      loadDocumentName();
    }
  }, [currentDocumentId, currentDocumentName, chatId]);

  // Trigger document analysis when indexing completes AFTER file upload
  useEffect(() => {
    const analyzeDocument = async () => {
      // Only run if explicitly requested after file upload
      if (!shouldAnalyzeDocument) return;
      if (!currentDocumentId || !chatId) return;

      // Only analyze once when status becomes "ready" (indexed)
      if (indexingStatus !== 'ready') return;

      // Check if already analyzed for THIS specific chat (to avoid duplicate analysis)
      const analyzedKey = `analyzed_${chatId}_${currentDocumentId}`;
      if (localStorage.getItem(analyzedKey)) {
        setShouldAnalyzeDocument(false);
        return;
      }

      try {
        console.log('🔬 Starting document analysis for chat:', chatId, 'document:', currentDocumentId);

        // Create a temporary "analyzing" message to show progress
        const tempAnalyzingMessage: Message = {
          id: `temp-analyzing-${Date.now()}`,
          chat_id: chatId,
          role: 'assistant',
          content: '⚙️ Анализирую содержимое документа...',
          created_at: new Date(),
          isNew: true
        };

        setMessages(prev => [...prev, tempAnalyzingMessage]);
        scrollTriggerRef.current++;

        // Call analysis API
        const { documentApi } = await import('@/lib/documentApi');
        const analysisResult = await documentApi.analyzeDocument(currentDocumentId);

        console.log('✅ Analysis completed for chat:', chatId, 'result:', analysisResult);

        // Mark as analyzed for THIS chat
        localStorage.setItem(analyzedKey, 'true');

        // If drug name found and chat has default title, rename THIS chat
        if (analysisResult.analysis?.drugName) {
          // Re-fetch current chat to get latest title
          const currentChat = await chatApi.getChat(chatId);

          if (currentChat && (currentChat.title === 'Новый чат' || !currentChat.title)) {
            console.log('📝 Renaming chat', chatId, 'to:', analysisResult.analysis.drugName);
            await chatApi.updateChat(chatId, { title: analysisResult.analysis.drugName });
            await loadChats(); // Refresh chat list
          }
        }

        // Update existing indexing message with analysis results
        // (Backend will combine indexing info + analysis in one message)
        await documentApi.updateMessageWithAnalysis(
          currentDocumentId,
          chatId,
          analysisResult.analysis,
          wasDocumentReused
        );

        console.log('✅ Message updated with combined analysis');

        // Remove temporary analyzing message
        setMessages(prev => prev.filter(msg => msg.id !== tempAnalyzingMessage.id));

        // Reset flag after analysis
        setShouldAnalyzeDocument(false);

      } catch (error) {
        console.error('❌ Document analysis failed for chat:', chatId, error);

        // Remove temporary message on error
        setMessages(prev => prev.filter(msg => msg.id.startsWith('temp-analyzing-')));

        setShouldAnalyzeDocument(false);
      }
    };

    analyzeDocument();
  }, [shouldAnalyzeDocument, indexingStatus, currentDocumentId, chatId, currentDocumentName, wasDocumentReused, loadChats]);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTo({
        top: messagesContainerRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, scrollTriggerRef.current]);

  // ===== SSE hook for real-time message updates =====
  const handleMessageUpdate = useCallback((updatedData: { id: string; content: string; updated_at?: string }) => {
    // Update message in state when SSE event received and mark as new (for typewriter animation)
    setMessages(prev =>
      prev.map(msg =>
        msg.id === updatedData.id
          ? {
              ...msg,
              content: updatedData.content,
              updated_at: updatedData.updated_at ? new Date(updatedData.updated_at) : msg.updated_at,
              isNew: true, // Mark as new for animation
              isTyping: false // Ensure not showing typing indicator
            }
          : msg
      )
    );
  }, []);

  useChatEvents(chatId, handleMessageUpdate);

  // Load or create chat on mount or when currentChatId changes
  useEffect(() => {
    const initializeChat = async () => {
      try {
        setIsLoading(true);
        setError(null);
        setShouldAnalyzeDocument(false); // Reset analysis flag when switching chats

        // If currentChatId is null, create a new chat
        if (currentChatId === null) {
          // Check localStorage for existing chat
          const storedChatId = localStorage.getItem('currentChatId');

          if (storedChatId) {
            // Try to load existing chat
            try {
              const chat = await chatApi.getChat(storedChatId);
              setChatId(chat.id);
              setCurrentChatId(chat.id);

              // Use messages directly from API with questionnaire_data
              console.log('📥 [ChatContainer] Loading stored chat messages:', {
                chatId: chat.id,
                totalMessages: chat.messages?.length || 0,
                hasQuestionnaireData: chat.messages?.some(m => m.questionnaire_data)
              });

              setMessages((chat.messages || []).map(msg => ({ ...msg, isTyping: false })).sort(sortByCreatedAt));
              return;
            } catch (err) {
              // Chat not found, create new one
              console.warn('Stored chat not found, creating new chat');
            }
          }

          // Create new chat
          const newChat = await chatApi.createChat({
            title: 'Новый чат'
          });
          setChatId(newChat.id);
          setCurrentChatId(newChat.id);
          localStorage.setItem('currentChatId', newChat.id);
          setMessages([]);

          // Reload chat list to include new chat
          await loadChats();
        } else {
          // Load existing chat by ID
          try {
            const chat = await chatApi.getChat(currentChatId);
            setChatId(chat.id);

            // Use messages directly from API - they already have questionnaire_data field
            const messagesFromApi = (chat.messages || []);

            // Debug logging
            console.log('📥 [ChatContainer] Loading chat messages:', {
              chatId: chat.id,
              totalMessages: messagesFromApi.length,
              messagesWithQuestionnaire: messagesFromApi.filter(m => m.questionnaire_data).map(m => ({
                id: m.id,
                hasQuestionnaireData: !!m.questionnaire_data,
                questionsCount: m.questionnaire_data?.questions?.length || 0
              }))
            });

            setMessages(messagesFromApi.map(msg => ({ ...msg, isTyping: false })).sort(sortByCreatedAt));
            localStorage.setItem('currentChatId', chat.id);

            // Load document ID and name from localStorage if exists
            const storedDocumentId = localStorage.getItem(`documentId_${chat.id}`);
            const storedDocumentName = localStorage.getItem(`documentName_${chat.id}`);
            if (storedDocumentId) {
              setCurrentDocumentId(storedDocumentId);
              setCurrentDocumentName(storedDocumentName);
            }
          } catch (err) {
            console.error('Failed to load chat:', err);
            setError('Не удалось загрузить чат');
          }
        }
      } catch (err) {
        console.error('Failed to initialize chat:', err);
        setError('Не удалось загрузить чат');
      } finally {
        setIsLoading(false);
      }
    };

    initializeChat();
  }, [currentChatId, setCurrentChatId, loadChats]);

  const handleSendMessage = async (content: string) => {
    if (!chatId) return;

    console.log('📤 [SendMessage] Starting message send:', { content, chatId });

    const tempUserId = `temp-user-${Date.now()}`;
    const tempLoadingId = `temp-loading-${Date.now()}`;

    // Add user message to UI immediately (optimistic update)
    const optimisticUserMessage: Message = {
      id: tempUserId,
      chat_id: chatId,
      role: 'user',
      content,
      created_at: new Date(),
      isNew: true
    };

    console.log('👤 [SendMessage] Adding optimistic user message:', tempUserId);

    // Add loading placeholder for AI response IMMEDIATELY
    const loadingMessage: Message = {
      id: tempLoadingId,
      chat_id: chatId,
      role: 'assistant',
      content: 'Обработка запроса...',
      created_at: new Date(),
      isNew: true,
      isTyping: true
    };

    console.log('⚙️ [SendMessage] Adding user message + typing indicator immediately');
    setMessages(prev => [...prev, optimisticUserMessage, loadingMessage]);
    scrollTriggerRef.current++;

    try {
      // Send user message - backend will generate AI response automatically
      const userMessage = await chatApi.createMessage(chatId, {
        role: 'user',
        content
      });

      console.log('✅ [SendMessage] User message sent, got real ID:', userMessage.id);

      // Replace optimistic message with real one from server (keep loading indicator)
      setMessages(prev => prev.map(msg =>
        msg.id === tempUserId ? userMessage : msg
      ));

      // Reload chats to update the timestamp/order
      await loadChats();

      // Poll for AI response with shorter interval
      const pollInterval = setInterval(async () => {
        try {
          // Reload messages to get AI response from backend
          const updatedMessages = await chatApi.getMessages(chatId);

          // Check if we have new assistant messages (not loading placeholder)
          const hasRealResponse = updatedMessages.some(
            msg => msg.role === 'assistant' &&
            msg.id !== tempLoadingId &&
            new Date(msg.created_at).getTime() > new Date(userMessage.created_at).getTime()
          );

          if (hasRealResponse) {
            console.log('✅ Real response detected, updating messages');

            // Remove loading placeholder and update with real messages
            const parsedMessages = updatedMessages.map(msg => {
              // Mark new assistant messages with isNew flag for typewriter animation
              const isNewAssistantMsg = msg.role === 'assistant' &&
                msg.id !== tempLoadingId &&
                new Date(msg.created_at).getTime() > new Date(userMessage.created_at).getTime();

              console.log('📝 Processing message:', {
                id: msg.id,
                role: msg.role,
                isNew: isNewAssistantMsg,
                contentPreview: msg.content.substring(0, 50)
              });

              // Parse questionnaire data if exists
              if (msg.role === 'assistant' && msg.content.includes('📋 Результаты анкеты')) {
                try {
                  const jsonMatch = msg.content.match(/\{[\s\S]*\}/);
                  if (jsonMatch) {
                    const questionnaireData = JSON.parse(jsonMatch[0]);
                    return { ...msg, questionnaire_data: questionnaireData, isNew: isNewAssistantMsg, isTyping: false };
                  }
                } catch (parseErr) {
                  console.error('Failed to parse questionnaire data:', parseErr);
                }
              }

              return isNewAssistantMsg ? { ...msg, isNew: true, isTyping: false } : { ...msg, isTyping: false };
            }).filter(msg => msg.id !== tempLoadingId);

            console.log('📦 Final parsed messages count:', parsedMessages.length);

            setMessages(parsedMessages.sort(sortByCreatedAt));
            scrollTriggerRef.current++;

            // Reload chats again after AI response
            await loadChats();

            // Stop polling
            clearInterval(pollInterval);
          }
        } catch (err) {
          console.error('Failed to reload messages:', err);
        }
      }, 500); // Poll every 500ms

      // Stop polling after 30 seconds if no response
      setTimeout(() => {
        clearInterval(pollInterval);
        // Remove loading message if still present
        setMessages(prev => prev.filter(msg => msg.id !== tempLoadingId));
      }, 30000);

    } catch (err) {
      console.error('Failed to send message:', err);
      setError('Не удалось отправить сообщение');
      // Remove loading message on error
      setMessages(prev => prev.filter(msg => msg.id !== tempLoadingId));
    }
  };

  const handleFileUpload = async (file: File) => {
    if (!chatId) return;

    const tempMessageId = `temp-upload-${Date.now()}`;
    const fileSizeLabel = formatFileSize(file.size);

    const placeholderMessage: Message = {
      id: tempMessageId,
      chat_id: chatId,
      role: 'assistant',
      content: `⚙️ Загружаю документ ${file.name} (${fileSizeLabel})...`,
      created_at: new Date(),
      isNew: true
    };

    setMessages(prev => {
      const next = [...prev, placeholderMessage];
      return next.sort(sortByCreatedAt);
    });
    scrollTriggerRef.current += 1;

    try {
      setIsUploading(true);
      setError(null);

      const { userMessage, statusMessage, documentId, reusedExisting } = await chatApi.uploadFile(chatId, file);

      // Set current document ID and name to start tracking indexing status
      setCurrentDocumentId(documentId);
      setCurrentDocumentName(file.name);
      setWasDocumentReused(reusedExisting); // Track if document was reused

      // Update chat with document_id
      try {
        await chatApi.updateChat(chatId, { document_id: documentId });
        console.log('✅ Chat updated with document_id:', documentId);
      } catch (err) {
        console.error('Failed to update chat with document_id:', err);
      }

      // Save document ID and name to localStorage for this chat (fallback)
      localStorage.setItem(`documentId_${chatId}`, documentId);
      localStorage.setItem(`documentName_${chatId}`, file.name);

      // Request analysis after file upload
      console.log('📁 File uploaded, requesting analysis when indexing completes');
      setShouldAnalyzeDocument(true);

      setMessages(prev => {
        let nextMessages = prev.map(msg =>
          msg.id === tempMessageId
            ? { ...statusMessage, isNew: true, document_id: documentId }
            : msg
        );

        const hasStatusMessage = nextMessages.some(msg => msg.id === statusMessage.id);
        if (!hasStatusMessage) {
          nextMessages = [...nextMessages.filter(msg => msg.id !== tempMessageId), { ...statusMessage, isNew: true, document_id: documentId }];
        }

        const hasUserMessage = nextMessages.some(msg => msg.id === userMessage.id);
        if (!hasUserMessage) {
          nextMessages = [...nextMessages, { ...userMessage, isNew: true, document_id: documentId }];
        }

        return nextMessages.sort(sortByCreatedAt);
      });

      scrollTriggerRef.current += 1;

      await loadChats();
    } catch (err) {
      console.error('Failed to upload file:', err);
      setError('Не удалось загрузить файл');
      setMessages(prev => prev.filter(msg => msg.id !== tempMessageId));
    } finally {
      setIsUploading(false);
    }
  };

  // Action button handler for question sets
  const handleQuestionSetClick = async (questionSetId: string, title: string) => {
    console.log('🔥 handleQuestionSetClick called:', { questionSetId, title, chatId });
    if (!chatId) {
      console.error('❌ No chatId available');
      return;
    }

    try {
      // Load question set with questions
      console.log('📋 Loading question set...');
      const { questionApi } = await import('@/lib/questionApi');
      const questionSet = await questionApi.getQuestionSet(questionSetId, true);
      console.log('✅ Question set loaded:', questionSet);

      if (!questionSet.questionItems || questionSet.questionItems.length === 0) {
        alert('В этом наборе нет вопросов');
        return;
      }

      // Sort questions by order
      const sortedQuestions = [...questionSet.questionItems].sort((a, b) => a.order - b.order);

      // Initialize questionnaire state
      console.log('🎯 Initializing questionnaire state...');
      setQuestionnaireState({
        isActive: true,
        questionnaireName: title,
        questions: sortedQuestions.map(q => ({
          id: q.id,
          title: q.title,
          prompt: q.prompt
        })),
        answers: {},
        currentQuestionIndex: 0,
        isCompleted: false
      });

      // Start processing questionnaire
      try {
        console.log('🚀 Calling questionnaire API...', { chatId, questionSetId });
        const response = await questionnaireApi.processQuestionnaire({
          chatId,
          questionSetId
        });
        console.log('✨ Questionnaire API response:', response);

        // Process answers sequentially with animation
        for (let i = 0; i < response.answers.length; i++) {
          const answerData = response.answers[i];

          // Update state to show loading for current question
          setQuestionnaireState(prev => ({
            ...prev,
            currentQuestionIndex: i
          }));

          // Simulate processing delay (for animation effect)
          await new Promise(resolve => setTimeout(resolve, 800));

          // Add answer to state
          const isLastQuestion = i + 1 >= response.answers.length;
          setQuestionnaireState(prev => ({
            ...prev,
            answers: {
              ...prev.answers,
              [i]: answerData.answer
            },
            currentQuestionIndex: isLastQuestion ? -1 : i + 1,
            isCompleted: isLastQuestion
          }));

          // Save questionnaire to chat when completed
          if (isLastQuestion) {
            console.log('💾 Saving questionnaire to chat...');
            try {
              // Build answers object
              const allAnswers: Record<number, string> = {};
              for (let j = 0; j <= i; j++) {
                allAnswers[j] = response.answers[j].answer;
              }

              // Create questionnaire data structure
              const questionnaireData = {
                type: 'questionnaire' as const,
                questionSetId,
                questionnaireName: title,
                questions: sortedQuestions.map(q => ({
                  id: q.id,
                  title: q.title,
                  prompt: q.prompt
                })),
                answers: allAnswers,
                completedAt: new Date().toISOString()
              };

              // Save as assistant message with questionnaire_data field
              const questionnaireMessage = await chatApi.createMessage(chatId, {
                role: 'assistant',
                content: `📋 Результаты анкеты "${title}"`,
                questionnaire_data: questionnaireData
              });

              // Add to messages with questionnaire_data flag
              setMessages(prev => [...prev, {
                ...questionnaireMessage,
                questionnaire_data: questionnaireData
              }]);

              console.log('✅ Questionnaire saved to chat');

              // IMPORTANT: Unlock chat after questionnaire completion
              console.log('🔓 Unlocking chat after questionnaire completion...');
              setQuestionnaireState(prev => ({
                ...prev,
                isActive: false
              }));
              console.log('✅ Chat unlocked and ready for normal messages');

            } catch (saveErr) {
              console.error('Failed to save questionnaire:', saveErr);
            }
          }
        }

      } catch (err) {
        console.error('Failed to process questionnaire:', err);
        alert('Не удалось обработать анкету');
        // Reset questionnaire state on error
        setQuestionnaireState({
          isActive: false,
          questionnaireName: '',
          questions: [],
          answers: {},
          currentQuestionIndex: -1,
          isCompleted: false
        });
      }

      // Reload chats to update the timestamp/order
      await loadChats();

    } catch (err) {
      console.error('Failed to execute question set:', err);
      alert('Не удалось загрузить вопросы анкеты');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-gray-400">Загрузка чата...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-red-400">{error}</div>
      </div>
    );
  }

  // Handle questionnaire export
  const handleQuestionnaireExport = () => {
    // TODO: Implement export functionality (CSV, JSON, PDF)
    console.log('Exporting questionnaire:', questionnaireState);
    alert('Функция экспорта будет реализована в следующей версии');
  };

  return (
    <div className="flex flex-col h-full">
      <div ref={messagesContainerRef} className="flex-1 overflow-auto">
        {/* Show active questionnaire processing if active and not completed */}
        {questionnaireState.isActive && !questionnaireState.isCompleted ? (
          <div className="p-4">
            <QuestionnaireTable
              questionnaireName={questionnaireState.questionnaireName}
              questions={questionnaireState.questions}
              answers={questionnaireState.answers}
              currentQuestionIndex={questionnaireState.currentQuestionIndex}
              isCompleted={questionnaireState.isCompleted}
              onExport={handleQuestionnaireExport}
            />
          </div>
        ) : (
          <MessageList
            messages={messages}
            scrollTrigger={scrollTriggerRef.current}
            onUpdateMessages={setMessages}
            chatId={currentChatId || undefined}
            documentId={currentDocumentId || undefined}
          />
        )}
      </div>
      {isUploading && (
        <div className="px-4 py-2 bg-blue-900/20 border-t border-blue-700 text-blue-300 text-sm">
          Загрузка файла...
        </div>
      )}
      <ActionButtons
        status={indexingStatus}
        fragmentCount={fragmentCount}
        onQuestionSetClick={handleQuestionSetClick}
      />
      <ChatInput
        onSend={handleSendMessage}
        onFileUpload={handleFileUpload}
        disabled={isUploading || questionnaireState.isActive}
        placeholder={
          isUploading
            ? "Загрузка файла..."
            : questionnaireState.isActive
            ? "Анкета выполняется..."
            : undefined
        }
      />
    </div>
  );
}