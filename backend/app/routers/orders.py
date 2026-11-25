"""Order tracking: a private link for the owner, and status updates from staff."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..db import get_session, iso, utcnow
from ..journeys import event_out, new_event, next_status, tracking_view
from ..models import Order
from ..realtime import hub
from ..security import require_agent

router = APIRouter(tags=["orders"])


async def _order(session: AsyncSession, token: str) -> Order:
    o = await session.scalar(select(Order).where(Order.tracking_token == token))
    if o is None:
        raise HTTPException(404, "No order with this tracking link")
    return o


@router.get("/track/{token}")
async def track(token: str, session: AsyncSession = Depends(get_session)):
    """The owner's tracking page. Anyone with the link sees status and dates only."""
    return tracking_view(await _order(session, token))


@router.post("/orders/{token}/advance", dependencies=[Depends(require_agent)])
async def advance(token: str, session: AsyncSession = Depends(get_session)):
    """Move the order to its next step (installation team or console). Sends a live update."""
    o = await _order(session, token)
    nxt = next_status(o.status)
    if nxt is None:
        raise HTTPException(409, "The order is already live")
    now = utcnow()
    o.status, o.updated_at = nxt, now
    o.history = [*(o.history or []), {"status": nxt, "at": iso(now)}]
    ev = new_event(o.case_id, "order_status", {"status": nxt, "bundle": o.bundle})
    session.add(ev)
    await session.commit()
    await hub.broadcast({"kind": "event", "event": event_out(ev)})
    return tracking_view(o)


@router.get("/orders", dependencies=[Depends(require_agent)])
async def list_orders(caseId: str | None = None, session: AsyncSession = Depends(get_session)):
    q = select(Order).order_by(Order.created_at.desc()).limit(200)
    if caseId:
        q = q.where(Order.case_id == caseId)
    return [{"caseId": o.case_id, "trackingToken": o.tracking_token, "createdAt": iso(o.created_at),
             **tracking_view(o)} for o in (await session.scalars(q)).all()]
