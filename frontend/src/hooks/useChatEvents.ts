import { useEffect, useRef } from 'react';

interface ChatEventData {
  id: string;
  content: string;
  updated_at?: string;
}

export function useChatEvents(
  chatId: string | null,
  onMessageUpdated: (data: ChatEventData) => void
) {
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!chatId) return;

    // Create SSE connection
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3510';
    const eventSource = new EventSource(`${apiUrl}/api/v1/chat/${chatId}/events`);
    eventSourceRef.current = eventSource;

    // Handle connection
    eventSource.addEventListener('connected', (e) => {
      console.log('SSE connected:', e.data);
    });

    // Handle message updates
    eventSource.addEventListener('message_updated', (e) => {
      try {
        const data: ChatEventData = JSON.parse(e.data);
        onMessageUpdated(data);
      } catch (err) {
        console.error('Failed to parse SSE event:', err);
      }
    });

    // Handle errors
    eventSource.onerror = (err) => {
      console.error('SSE error:', err);
      // Browser will automatically reconnect
    };

    // Cleanup on unmount
    return () => {
      eventSource.close();
      eventSourceRef.current = null;
    };
  }, [chatId, onMessageUpdated]);

  return eventSourceRef;
}
