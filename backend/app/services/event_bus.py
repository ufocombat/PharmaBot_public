"""
Simple in-memory event bus for SSE
For production: use Redis pub/sub
"""
import asyncio
from typing import Dict, Set
from dataclasses import dataclass


@dataclass
class ChatEvent:
    """Chat event data"""
    chat_id: str
    event_type: str  # "message_created", "message_updated"
    data: dict


class EventBus:
    """In-memory event bus for real-time updates"""

    def __init__(self):
        # chat_id -> set of queues
        self._subscribers: Dict[str, Set[asyncio.Queue]] = {}

    async def subscribe(self, chat_id: str) -> asyncio.Queue:
        """Subscribe to chat events"""
        queue: asyncio.Queue = asyncio.Queue()

        if chat_id not in self._subscribers:
            self._subscribers[chat_id] = set()

        self._subscribers[chat_id].add(queue)
        return queue

    async def unsubscribe(self, chat_id: str, queue: asyncio.Queue):
        """Unsubscribe from chat events"""
        if chat_id in self._subscribers:
            self._subscribers[chat_id].discard(queue)

            # Cleanup empty sets
            if not self._subscribers[chat_id]:
                del self._subscribers[chat_id]

    async def publish(self, event: ChatEvent):
        """Publish event to all subscribers"""
        if event.chat_id in self._subscribers:
            # Send to all subscribers
            for queue in self._subscribers[event.chat_id]:
                try:
                    await queue.put(event)
                except Exception as e:
                    print(f"Error publishing event: {e}")


# Global event bus instance
event_bus = EventBus()
