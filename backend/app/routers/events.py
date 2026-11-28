"""The shared journey event log: the app writes, the console reads live."""
import json
from datetime import datetime
from typing import Annotated, Union

from fastapi import APIRouter, Body, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from ..config import settings
from ..db import get_session, parse_ts, utcnow
from ..journeys import apply_event, event_out
from ..models import Consent, Document, Event, Lead, Order
from ..privacy import clean
from ..realtime import bus, hub
from ..security import require_agent
from ..storage import store

router = APIRouter(tags=["events"])
MAX_DATA_BYTES = 8000


class EventIn(BaseModel):
    id: str = Field(min_length=1, max_length=80)
    ts: datetime
    caseId: str = Field(default="", max_length=40)
    sessionId: str = Field(default="", max_length=40)
    type: str = Field(pattern=r"^[a-z_]{2,40}$")
    lang: str = Field(default="", max_length=20)
    advisorMode: str = Field(default="", max_length=20)
    data: dict = Field(default_factory=dict)


@router.post("/events")
async def add_events(payload: Annotated[Union[list[EventIn], EventIn], Body()],
                     session: AsyncSession = Depends(get_session)):
    """Save one event or a batch. Re-sending the same event id is harmless (it is skipped)."""
    items = payload if isinstance(payload, list) else [payload]
    if len(items) > 200:
        raise HTTPException(413, "At most 200 events per call")
    for it in items:
        if len(json.dumps(it.data)) > MAX_DATA_BYTES:
            raise HTTPException(413, f"Event {it.id} data is too large")
    known = set((await session.scalars(select(Event.id).where(Event.id.in_([i.id for i in items])))).all())
    saved, extras = [], []
    for it in items:
        if it.id in known:
            continue
        known.add(it.id)
        ev = Event(id=it.id, ts=parse_ts(it.ts), case_id=it.caseId, session_id=it.sessionId, type=it.type,
                   lang=it.lang, advisor_mode=it.advisorMode, data=clean(it.data), received_at=utcnow())
        session.add(ev)
        extra = await apply_event(session, ev)
        if extra:
            extras.append({"id": it.id, "caseId": it.caseId, **extra})
        saved.append(ev)
    await session.commit()
    for ev in saved:  # tell every open console and tracker
        await bus.publish({"kind": "event", "event": event_out(ev)})
    return {"accepted": len(saved), "skipped": len(items) - len(saved), "results": extras}


@router.get("/events")
async def list_events(since: datetime | None = None, caseId: str | None = None,
                      limit: int = Query(500, ge=1, le=2000), session: AsyncSession = Depends(get_session)):
    """Newest `limit` events (oldest first), optionally only after `since` or for one case."""
    q = select(Event)
    if since:
        q = q.where(Event.ts > parse_ts(since))
    if caseId:
        q = q.where(Event.case_id == caseId)
    rows = (await session.scalars(q.order_by(Event.ts.desc()).limit(limit))).all()
    return [event_out(e) for e in reversed(rows)]


@router.delete("/events", dependencies=[Depends(require_agent)])
async def reset_demo(session: AsyncSession = Depends(get_session)):
    """Reset demo: wipes journeys, consents, orders and documents. Off unless ALLOW_DEMO_RESET."""
    if not settings.allow_demo_reset:
        raise HTTPException(403, "Demo reset is switched off")
    cases = (await session.scalars(select(Document.case_id).distinct())).all()
    for c in cases:
        await run_in_threadpool(store.delete_case, c)
    for model in (Event, Consent, Order, Document, Lead):
        await session.execute(delete(model))
    await session.commit()
    await bus.publish({"kind": "reset"})
    return {"reset": True}


@router.get("/events/negotiate")
async def negotiate():
    """Where a console listens for live events: a Web PubSub address, or null for /events/stream."""
    try:
        url = await hub.client_url()
    except Exception:
        url = None
    return {"url": url, "realtime": hub.name if url else "local"}


@router.websocket("/events/stream")
async def stream(ws: WebSocket):
    """Live feed for the console: every new event as {"kind": "event", "event": {...}}."""
    await hub.connect(ws)
    try:
        while True:
            await ws.receive_text()  # clients only listen; this just notices when they leave
    except WebSocketDisconnect:
        pass
    finally:
        await hub.disconnect(ws)
