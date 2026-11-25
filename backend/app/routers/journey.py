"""Advisor, consent register, document upload links and funnel metrics."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from ..advisor import LANG_NAMES, read_owner_text
from ..db import get_session, iso, utcnow
from ..journeys import STAGE_RANK
from ..models import Consent, Document, Lead
from ..security import require_agent
from ..storage import store

router = APIRouter(tags=["journey"])


# ---------- advisor ----------
class AdvisorIn(BaseModel):
    text: str = Field(min_length=1, max_length=1000)
    lang: str = Field(default="en", max_length=5)


@router.post("/advisor/read")
async def advisor_read(body: AdvisorIn):
    """Understand the owner's sentence. Returns the four answers (or null), a reply and the mode."""
    lang = body.lang if body.lang in LANG_NAMES else "en"
    return await read_owner_text(body.text, lang)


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


# ---------- funnel (success metrics) ----------
@router.get("/metrics/funnel", dependencies=[Depends(require_agent)])
async def funnel(session: AsyncSession = Depends(get_session)):
    """How many journeys reached each step: the live version of the case's funnel."""
    rows = dict((await session.execute(select(Lead.stage, func.count()).group_by(Lead.stage))).all())
    stages = sorted(STAGE_RANK, key=STAGE_RANK.get)
    reached = {s: sum(n for st, n in rows.items() if STAGE_RANK.get(st, 0) >= STAGE_RANK[s]) for s in stages}
    return {"journeys": reached.get("started", 0), "reached": reached}
