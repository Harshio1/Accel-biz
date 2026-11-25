"""Live updates to the console and the tracker.

LocalHub keeps the open WebSocket connections in this one server process, which is right for a
laptop and a single Azure instance. With several instances behind auto-scaling, connections
must not live inside one instance, so production swaps in Azure Web PubSub behind the same
two methods (connect/broadcast). The routers never know which one is used.
"""
import asyncio
import logging

from fastapi import WebSocket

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

    @property
    def count(self) -> int:
        return len(self._clients)


hub = LocalHub()
