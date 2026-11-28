"""Live updates to the console and the tracker, and the event queue behind them.

Two pieces, each with a local fallback so a laptop needs nothing from Azure:

1. The hub sends a message to every open console.
   - LocalHub keeps the open WebSocket connections inside this one server process (laptop).
   - WebPubSubHub (when WEBPUBSUB_CONNECTION_STRING is set) also sends through Azure Web PubSub,
     which holds the connections itself, so the API can run as many copies as it needs and every
     console still gets every event. Consoles ask /api/events/negotiate for a Web PubSub address;
     if that fails they fall back to this server's own /api/events/stream.

2. The bus decides how a saved event reaches the hub.
   - Without Service Bus, the request that saved the event broadcasts it straight away.
   - With Service Bus (SERVICEBUS_CONNECTION_STRING), the request only puts the event on the
     "journey-events" queue and returns. A background worker takes it off the queue and broadcasts
     it. A slow or failed broadcast no longer slows the owner's phone, failed messages are retried
     and finally parked in the dead-letter queue, and a burst of traffic waits in the queue.
     If Service Bus cannot be reached, the request broadcasts directly, so nothing is lost.
"""
import asyncio
import json
import logging

from fastapi import WebSocket

from .config import settings

log = logging.getLogger(__name__)


class LocalHub:
    name = "local"

    def __init__(self) -> None:
        self._clients: set[WebSocket] = set()
        self._lock = asyncio.Lock()

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        async with self._lock:
            self._clients.add(ws)

    async def disconnect(self, ws: WebSocket) -> None:
        async with self._lock:
            self._clients.discard(ws)

    async def broadcast(self, message: dict) -> None:
        async with self._lock:
            clients = list(self._clients)
        for ws in clients:
            try:
                await ws.send_json(message)
            except Exception:  # a closed tab or a dropped phone connection
                await self.disconnect(ws)

    async def client_url(self) -> str | None:
        return None  # consoles use this server's own /api/events/stream

    async def close(self) -> None:
        pass

    @property
    def count(self) -> int:
        return len(self._clients)


class WebPubSubHub(LocalHub):
    """Azure Web PubSub, plus the local connections of consoles that could not reach it."""
    name = "webpubsub"

    def __init__(self, conn_str: str, hub_name: str) -> None:
        super().__init__()
        from azure.messaging.webpubsubservice.aio import WebPubSubServiceClient
        self._svc = WebPubSubServiceClient.from_connection_string(conn_str, hub=hub_name)

    async def broadcast(self, message: dict) -> None:
        await super().broadcast(message)
        try:
            await self._svc.send_to_all(json.dumps(message), content_type="text/plain")
        except Exception as e:
            log.warning("Web PubSub broadcast failed: %s", type(e).__name__)
            raise

    async def client_url(self) -> str | None:
        """A listen-only address for one console, valid for an hour."""
        token = await self._svc.get_client_access_token(minutes_to_expire=60)
        return token["url"]

    async def close(self) -> None:
        await self._svc.close()


def _make_hub() -> LocalHub:
    if settings.webpubsub_connection_string:
        try:
            return WebPubSubHub(settings.webpubsub_connection_string, settings.webpubsub_hub)
        except Exception as e:
            log.warning("Web PubSub unavailable, using local live updates: %s", type(e).__name__)
    return LocalHub()


hub = _make_hub()


class EventBus:
    """Hands saved events to the hub: through the Service Bus queue when set up, else directly."""

    def __init__(self) -> None:
        self.name = "direct"
        self._client = None
        self._sender = None
        self._task: asyncio.Task | None = None
        self.sent = 0       # put on the queue by this copy
        self.handled = 0    # taken off the queue and broadcast by this copy
        self.fallbacks = 0  # queue unreachable, broadcast directly instead

    async def start(self) -> None:
        if not settings.servicebus_connection_string:
            return
        try:
            from azure.servicebus.aio import ServiceBusClient
            self._client = ServiceBusClient.from_connection_string(settings.servicebus_connection_string)
            self._sender = self._client.get_queue_sender(settings.servicebus_queue)
            self._task = asyncio.create_task(self._worker())
            self.name = "servicebus"
        except Exception as e:
            log.warning("Service Bus unavailable, broadcasting directly: %s", type(e).__name__)
            self._client = self._sender = None

    async def publish(self, message: dict) -> None:
        if self._sender is not None:
            try:
                from azure.servicebus import ServiceBusMessage
                await self._sender.send_messages(ServiceBusMessage(json.dumps(message), content_type="application/json"))
                self.sent += 1
                return
            except Exception as e:
                self.fallbacks += 1
                log.warning("Service Bus send failed, broadcasting directly: %s", type(e).__name__)
        await self._broadcast(message)

    async def _broadcast(self, message: dict) -> None:
        try:
            await hub.broadcast(message)
        except Exception:
            pass  # already logged; the console catches up from GET /api/events

    async def _worker(self) -> None:
        """Takes events off the queue and broadcasts them. Restarts itself after any error."""
        while True:
            try:
                async with self._client.get_queue_receiver(settings.servicebus_queue, max_wait_time=20) as rx:
                    while True:
                        for msg in await rx.receive_messages(max_message_count=50, max_wait_time=20):
                            try:
                                message = json.loads(str(msg))
                                await hub.broadcast(message)
                                await rx.complete_message(msg)
                                self.handled += 1
                            except json.JSONDecodeError:
                                await rx.dead_letter_message(msg, reason="not JSON")
                            except Exception as e:  # leave it on the queue: Service Bus retries it
                                log.warning("Broadcast from the queue failed, will retry: %s", type(e).__name__)
                                await rx.abandon_message(msg)
            except asyncio.CancelledError:
                raise
            except Exception as e:
                log.warning("Service Bus worker stopped, restarting in 5 s: %s", type(e).__name__)
                await asyncio.sleep(5)

    async def close(self) -> None:
        if self._task:
            self._task.cancel()
        for c in (self._sender, self._client):
            if c is not None:
                try:
                    await c.close()
                except Exception:
                    pass


bus = EventBus()
