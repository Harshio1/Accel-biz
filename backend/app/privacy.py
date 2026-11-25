"""Masking, so full identifiers never sit in logs, events or text sent to the AI service.

The app already masks before sending; the server masks again (defence in depth).
"""
import re

GSTIN_RE = re.compile(r"\b\d{2}[A-Z0-9]{10}[0-9A-Z]Z[0-9A-Z]\b")
GSTIN_ANYCASE_RE = re.compile(GSTIN_RE.pattern, re.I)  # owners may type in lower case
UDYAM_RE = re.compile(r"UDYAM-[A-Z]{2}-\d{2}-\d{7}", re.I)
PHONE_RE = re.compile(r"(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)")
AADHAAR_RE = re.compile(r"(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)")
PAN_RE = re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b", re.I)


def _keep_ends(v: str) -> str:
    return v[:2] + "*" * (len(v) - 5) + v[-3:]


def mask_ids(s: str) -> str:
    """GSTIN and Udyam numbers keep their first 2 and last 3 characters, as in the app."""
    s = GSTIN_RE.sub(lambda m: _keep_ends(m.group(0)), s)
    return UDYAM_RE.sub(lambda m: _keep_ends(m.group(0)), s)


def clean(value):
    """Mask identifiers anywhere inside an event's data."""
    if isinstance(value, str):
        return mask_ids(value)
    if isinstance(value, list):
        return [clean(v) for v in value]
    if isinstance(value, dict):
        return {k: clean(v) for k, v in value.items()}
    return value


def for_ai(text: str) -> str:
    """Text the owner typed, made safe to send to the AI: no phone, ID or tax numbers."""
    text = GSTIN_ANYCASE_RE.sub("[GSTIN]", text)
    text = UDYAM_RE.sub("[UDYAM]", text)
    text = AADHAAR_RE.sub("[ID]", text)
    text = PHONE_RE.sub("[PHONE]", text)
    text = PAN_RE.sub("[ID]", text)
    return text
