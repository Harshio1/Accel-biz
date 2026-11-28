"""Advisor, consent register, document upload links and funnel metrics."""
import logging

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from ..advisor import LANG_NAMES, ai_enabled, read_owner_text
from ..ai_write import allowed, write
from .. import docread
from ..db import get_session, iso, utcnow
from ..journeys import STAGE_RANK
from ..models import Consent, Document, Lead
from ..security import require_agent
from ..storage import store

router = APIRouter(tags=["journey"])
log = logging.getLogger(__name__)


# ---------- advisor ----------
class AdvisorIn(BaseModel):
    text: str = Field(min_length=1, max_length=1000)
    lang: str = Field(default="en", max_length=5)


@router.post("/advisor/read")
async def advisor_read(body: AdvisorIn):
    """Understand the owner's sentence. Returns the four answers (or null), a reply and the mode."""
    lang = body.lang if body.lang in LANG_NAMES else "en"
    return await read_owner_text(body.text, lang)


# ---------- AI writing for the app (explainer, plan questions, agent brief, come-back message) ----------
class WriteIn(BaseModel):
    task: str = Field(pattern="^(fix|qa|brief|nudge)$")
    text: str = Field(min_length=1, max_length=20000)
    lang: str = Field(default="en", max_length=5)


@router.post("/ai/write")
async def ai_write(body: WriteIn, request: Request):
    """One of four fixed writing tasks. 503 when AI is off or fails: the app then uses its offline fallback."""
    if not ai_enabled():
        raise HTTPException(503, "AI is off on this server")
    caller = request.headers.get("x-forwarded-for", request.client.host if request.client else "?").split(",")[0].strip()
    if not allowed(caller):
        raise HTTPException(429, "Too many AI requests, try again in a minute")
    try:
        return {"text": await write(body.task, body.lang, body.text), "mode": "ai"}
    except Exception as e:
        log.warning("AI write (%s) failed: %s", body.task, type(e).__name__)
        raise HTTPException(503, "AI could not answer") from e


# ---------- consent register (staff) ----------
@router.get("/consents", dependencies=[Depends(require_agent)])
async def consents(caseId: str | None = None, session: AsyncSession = Depends(get_session)):
    q = select(Consent).order_by(Consent.ts.desc()).limit(500)
    if caseId:
        q = q.where(Consent.case_id == caseId)
    return [{"caseId": c.case_id, "action": c.action, "purpose": c.purpose, "noticeVersion": c.notice_version,
             "language": c.language, "ts": iso(c.ts)} for c in (await session.scalars(q)).all()]


async def has_active_consent(session: AsyncSession, case_id: str) -> bool:
    last = await session.scalar(select(Consent).where(Consent.case_id == case_id)
                                .order_by(Consent.ts.desc(), Consent.id.desc()).limit(1))
    return bool(last and last.action == "given")


# ---------- KYC document upload ----------
class UploadIn(BaseModel):
    caseId: str = Field(min_length=1, max_length=40, pattern=r"^[A-Za-z0-9_-]+$")
    docType: str = Field(pattern=r"^(gst|udyam|id|bill)$")


@router.post("/documents/upload-url")
async def upload_url(body: UploadIn, session: AsyncSession = Depends(get_session)):
    """A 10-minute, write-only link the phone uses to upload one photo straight to storage.
    Refused unless the owner has given consent and not withdrawn it (DPDP: consent first)."""
    if not await has_active_consent(session, body.caseId):
        raise HTTPException(409, "Consent is needed before documents can be uploaded")
    if not store.enabled:
        raise HTTPException(503, "Document storage is not switched on")
    name = f"{body.caseId}/{body.docType}_{int(utcnow().timestamp())}.jpg"
    url = await run_in_threadpool(store.upload_url, name)
    session.add(Document(case_id=body.caseId, doc_type=body.docType, blob_name=name))
    await session.commit()
    return {"uploadUrl": url, "blobName": name, "headers": {"x-ms-blob-type": "BlockBlob"}}


@router.post("/kyc/read")
async def kyc_read(request: Request, caseId: str, slot: str, session: AsyncSession = Depends(get_session)):
    """Backup reader for one document photo (raw image bytes in the body), used only when the phone
    could not read it. Consent first; nothing is stored. Returns the text for the phone's own checks."""
    if not (0 < len(caseId) <= 40) or not caseId.replace("_", "").replace("-", "").isalnum() or slot not in ("gst", "udyam", "id", "bill"):
        raise HTTPException(422, "Bad case or document")
    if not await has_active_consent(session, caseId):
        raise HTTPException(409, "Consent is needed before documents can be read")
    try:
        out = await docread.read_text(await request.body())
    except docread.ReadError as e:
        raise HTTPException(e.status, str(e))
    return {**out, "reader": "azure-document-intelligence"}


# ---------- funnel (success metrics) ----------
@router.get("/metrics/funnel", dependencies=[Depends(require_agent)])
async def funnel(session: AsyncSession = Depends(get_session)):
    """How many journeys reached each step: the live version of the case's funnel."""
    rows = dict((await session.execute(select(Lead.stage, func.count()).group_by(Lead.stage))).all())
    stages = sorted(STAGE_RANK, key=STAGE_RANK.get)
    reached = {s: sum(n for st, n in rows.items() if STAGE_RANK.get(st, 0) >= STAGE_RANK[s]) for s in stages}
    return {"journeys": reached.get("started", 0), "reached": reached}
