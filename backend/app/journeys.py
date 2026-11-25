"""What each journey event means for the business records.

The app and console send events (the same shape the console already reads). Saving an event also
keeps the lead's stage, the consent register and the orders up to date, in the same database
transaction, so the records can never disagree with the event log.
"""
import secrets

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from .db import iso, parse_ts, utcnow
from .models import Consent, Document, Event, Lead, Order
from .storage import store

STAGE_OF = {"journey_started": "started", "advisor_answered": "advised", "bundle_priced": "priced",
            "consent_given": "consented", "verified": "verified", "order_placed": "ordered"}
STAGE_RANK = {s: i for i, s in enumerate(["started", "advised", "priced", "consented", "verified", "ordered", "live"])}

ORDER_STEPS = [("placed", "Order placed"), ("docs_approved", "Documents approved"),
               ("install_booked", "Installation booked"), ("engineer_on_way", "Engineer on the way"),
               ("live", "You are live")]
STEP_KEYS = [k for k, _ in ORDER_STEPS]


def event_out(e: Event) -> dict:
    """An event in the exact shape the app and console use."""
    return {"id": e.id, "ts": iso(e.ts), "caseId": e.case_id, "sessionId": e.session_id, "type": e.type,
            "lang": e.lang, "advisorMode": e.advisor_mode, "data": e.data or {}}


async def _lead(session: AsyncSession, case_id: str) -> Lead:
    lead = await session.get(Lead, case_id)
    if lead is None:
        lead = Lead(case_id=case_id, stage="started", first_seen=utcnow(), last_seen=utcnow())
        session.add(lead)
    return lead


async def apply_event(session: AsyncSession, ev: Event) -> dict:
    """Update leads, consents and orders for one new event. Returns extra info for the caller."""
    out: dict = {}
    if not ev.case_id:
        return out
    d = ev.data or {}
    lead = await _lead(session, ev.case_id)
    lead.last_seen = utcnow()
    stage = STAGE_OF.get(ev.type)
    if stage and STAGE_RANK[stage] > STAGE_RANK.get(lead.stage, 0):
        lead.stage = stage

    if ev.type == "journey_started":
        lead.business = str(d.get("business") or lead.business or "")[:160] or None
        lead.city = str(d.get("city") or lead.city or "")[:60] or None
        if isinstance(d.get("staff"), int):
            lead.staff = d["staff"]
        if isinstance(d.get("leadScore"), (int, float)):
            lead.lead_score = float(d["leadScore"])
        lead.lead_tier = d.get("leadTier") or lead.lead_tier

    elif ev.type == "consent_given":
        session.add(Consent(case_id=ev.case_id, action="given", purpose=str(d.get("purpose", "")),
                            notice_version=str(d.get("noticeVersion", "")),
                            language=str(d.get("language") or ev.lang or ""), ts=ev.ts))

    elif ev.type == "consent_withdrawn":
        session.add(Consent(case_id=ev.case_id, action="withdrawn", purpose=str(d.get("purpose", "")),
                            notice_version=str(d.get("noticeVersion", "")), language=ev.lang or "", ts=ev.ts))
        out["documentsDeleted"] = await run_in_threadpool(store.delete_case, ev.case_id)
        await session.execute(delete(Document).where(Document.case_id == ev.case_id))

    elif ev.type == "order_placed":
        existing = await session.scalar(select(Order).where(Order.case_id == ev.case_id, Order.status != "cancelled"))
        if existing is None:
            existing = Order(tracking_token=secrets.token_urlsafe(12), case_id=ev.case_id,
                             bundle=str(d.get("bundle", ""))[:60], monthly_price=int(d.get("monthlyPrice") or 0),
                             install_slot=d.get("installSlot"), status="placed",
                             history=[{"status": "placed", "at": iso(ev.ts)}], created_at=ev.ts, updated_at=ev.ts)
            session.add(existing)
        out["trackingToken"] = existing.tracking_token
    return out


def tracking_view(o: Order) -> dict:
    """What the owner sees on the tracking link: status and dates only, no personal data."""
    reached = {h["status"]: h["at"] for h in (o.history or [])}
    cur = STEP_KEYS.index(o.status) if o.status in STEP_KEYS else 0
    return {"bundle": o.bundle, "monthlyPrice": o.monthly_price, "installSlot": o.install_slot,
            "status": o.status,
            "steps": [{"key": k, "label": label, "done": i <= cur, "at": reached.get(k)}
                      for i, (k, label) in enumerate(ORDER_STEPS)]}


def next_status(current: str) -> str | None:
    i = STEP_KEYS.index(current) if current in STEP_KEYS else -1
    return STEP_KEYS[i + 1] if 0 <= i < len(STEP_KEYS) - 1 else None


def new_event(case_id: str, type_: str, data: dict) -> Event:
    now = utcnow()
    return Event(id=f"evt_{int(now.timestamp() * 1000)}_srv{secrets.token_hex(3)}", ts=now, case_id=case_id,
                 session_id="server", type=type_, lang="", advisor_mode="", data=data, received_at=now)


__all__ = ["apply_event", "event_out", "tracking_view", "next_status", "new_event", "parse_ts", "ORDER_STEPS"]
