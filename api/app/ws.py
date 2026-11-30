"""WebSocket fan-out: one set of subscribers per route."""

from collections import defaultdict
from typing import Any

from fastapi import WebSocket, WebSocketDisconnect


class LiveHub:
    def __init__(self) -> None:
        self.subscribers: dict[str, set[WebSocket]] = defaultdict(set)

    async def connect(self, route_id: str, ws: WebSocket) -> None:
        await ws.accept()
        self.subscribers[route_id].add(ws)

    def disconnect(self, route_id: str, ws: WebSocket) -> None:
        self.subscribers[route_id].discard(ws)

    async def broadcast(self, route_id: str, message: dict[str, Any]) -> None:
        dead = []
        for ws in list(self.subscribers.get(route_id, ())):
            try:
                await ws.send_json(message)
            except (WebSocketDisconnect, RuntimeError):  # client vanished mid-send
                dead.append(ws)
        for ws in dead:
            self.disconnect(route_id, ws)
