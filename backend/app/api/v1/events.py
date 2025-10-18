"""
Server-Sent Events (SSE) endpoint for real-time chat updates
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sse_starlette.sse import EventSourceResponse
import asyncio
import json

from app.api.deps import get_db
from app.crud import chat as chat_crud
from app.services.event_bus import event_bus

router = APIRouter()


@router.get("/{chat_id}/events")
async def chat_events(
    chat_id: str,
    db: Session = Depends(get_db)
):
    """
    SSE endpoint for real-time chat updates

    Client usage:
        const eventSource = new EventSource('/api/v1/chat/{chat_id}/events');
        eventSource.addEventListener('message_updated', (e) => {
            const data = JSON.parse(e.data);
            console.log('Message updated:', data);
        });
    """
    # Verify chat exists
    chat = chat_crud.get_chat(db, chat_id)
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")

    async def event_generator():
        """Generate SSE events"""
        # Subscribe to chat events
        queue = await event_bus.subscribe(chat_id)

        try:
            # Send initial connection event
            yield {
                "event": "connected",
                "data": json.dumps({"chat_id": chat_id})
            }

            # Stream events as they arrive
            while True:
                try:
                    # Wait for event with timeout
                    event = await asyncio.wait_for(queue.get(), timeout=30.0)

                    # Send event to client
                    yield {
                        "event": event.event_type,
                        "data": json.dumps(event.data)
                    }

                except asyncio.TimeoutError:
                    # Send keepalive ping every 30 seconds
                    yield {
                        "event": "ping",
                        "data": json.dumps({"time": str(asyncio.get_event_loop().time())})
                    }

        except asyncio.CancelledError:
            # Client disconnected
            pass
        finally:
            # Cleanup subscription
            await event_bus.unsubscribe(chat_id, queue)

    return EventSourceResponse(event_generator())