"""Backup document reader: Azure AI Document Intelligence (prebuilt "read" model).

The phone reads every document itself first (Tesseract.js): fast, and the photo stays on the phone.
Only when the phone cannot find the key field on a sharp photo of the right document does the app
send that one photo here. The text goes back to the phone, which runs the same checks on it.
Neither the photo nor the text is stored. Off unless DOCINTEL_ENDPOINT and DOCINTEL_KEY are set.
"""
import asyncio
import logging
import time
from collections import deque

import httpx

from .config import settings

log = logging.getLogger(__name__)
API_VERSION = "2024-11-30"
MAX_BYTES = 4 * 1024 * 1024          # the free tier reads files up to 4 MB
PER_MINUTE = 15                      # the free tier allows 20 calls a minute (each read is 1 call + polls)
_recent: deque[float] = deque()


def enabled() -> bool:
    return bool(settings.docintel_endpoint and settings.docintel_key)


def _allow() -> bool:
    now = time.monotonic()
    while _recent and now - _recent[0] > 60:
        _recent.popleft()
    if len(_recent) >= PER_MINUTE:
        return False
    _recent.append(now)
    return True


class ReadError(Exception):
    def __init__(self, status: int, msg: str):
        super().__init__(msg)
        self.status = status


async def read_text(image: bytes, timeout: float = 25.0) -> dict:
    """Returns {"text": all lines joined by newlines, "confidence": 0-100 average word confidence}."""
    if not enabled():
        raise ReadError(503, "Cloud reading is not set up")
    if not image or len(image) > MAX_BYTES:
        raise ReadError(413, "The photo must be under 4 MB")
    if not _allow():
        raise ReadError(429, "Too many reads this minute")
    base = settings.docintel_endpoint.rstrip("/")
    headers = {"Ocp-Apim-Subscription-Key": settings.docintel_key}
    deadline = time.monotonic() + timeout
    async with httpx.AsyncClient(timeout=15) as http:
        r = await http.post(f"{base}/documentintelligence/documentModels/prebuilt-read:analyze",
                            params={"api-version": API_VERSION}, content=image,
                            headers={**headers, "Content-Type": "application/octet-stream"})
        if r.status_code != 202:
            log.warning("Document Intelligence refused the photo: %s", r.status_code)
            raise ReadError(502 if r.status_code >= 500 or r.status_code == 401 else 422, "The cloud reader could not read this photo")
        op = r.headers["Operation-Location"]
        while True:
            await asyncio.sleep(0.8)
            res = (await http.get(op, headers=headers)).json()
            status = res.get("status")
            if status == "succeeded":
                break
            if status == "failed" or time.monotonic() > deadline:
                raise ReadError(504, "The cloud reader took too long")
    result = res.get("analyzeResult") or {}
    lines = [ln.get("content", "") for p in result.get("pages", []) for ln in p.get("lines", [])]
    words = [w.get("confidence", 0) for p in result.get("pages", []) for w in p.get("words", [])]
    text = "\n".join(lines) or result.get("content", "")
    conf = round(100 * sum(words) / len(words)) if words else 0
    return {"text": text, "confidence": conf}
