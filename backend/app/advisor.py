"""Advisor: turn the owner's own words into the four advisor answers.

AI is used only to understand language. It never names a product or a price: the rules engine
picks the bundle from the catalogue. If no AI is configured, or the call fails, the offline
keyword reader answers instead, so the journey never stops.

Answer codes (same as the app):
  q0 kind of business: 0 clinic/health, 1 CA/law/consulting, 2 realty/insurance/travel, 3 shop/retail, 4 factory/workshop
  q1 staff: 0 for 1-8, 1 for 9-15, 2 for 16+
  q2 phone numbers: 0 one, 1 two, 2 three or more
  q3 GST number: 0 yes, 1 no, 2 not sure
"""
import json
import logging
import re

import httpx

from .config import settings
from .privacy import for_ai

log = logging.getLogger(__name__)

LANG_NAMES = {"en": "English", "hi": "Hindi", "mr": "Marathi", "ta": "Tamil", "kn": "Kannada",
              "gu": "Gujarati", "te": "Telugu", "bn": "Bengali", "pa": "Punjabi", "ml": "Malayalam"}
LIMITS = {"q0": 5, "q1": 3, "q2": 3, "q3": 3}
TIMEOUT = httpx.Timeout(8.0)


def system_prompt(lang: str) -> str:
    return (
        "You are the intake advisor for Accel Biz, a bundle of broadband, business SIMs, email and "
        "security for small offices in India. Read the owner's message and return ONLY a JSON object, "
        "no markdown, with integer fields (or null when the message does not say):\n"
        "q0 kind of business: 0 clinic/health, 1 CA/law/consulting, 2 realty/insurance/travel, "
        "3 shop/retail, 4 factory/workshop\n"
        "q1 staff: 0 for 1-8 people, 1 for 9-15, 2 for 16 or more\n"
        "q2 phone numbers needed: 0 for one, 1 for two, 2 for three or more\n"
        "q3 has a GST number: 0 yes, 1 no, 2 not sure\n"
        f"reply: one or two warm sentences in {LANG_NAMES.get(lang, 'English')} that say what you "
        "understood and that the plan comes next. Never ask for or repeat phone numbers or ID numbers. "
        "Do not name prices or products; a rules engine picks the bundle from the catalogue."
    )


# ---------- offline keyword reader (a port of the app's localRead) ----------
NUM_WORDS = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8,
             "nine": 9, "ten": 10, "eleven": 11, "twelve": 12, "fifteen": 15, "twenty": 20}
NUM = r"(\d+|" + "|".join(NUM_WORDS) + ")"


def _num(s: str) -> int:
    return int(s) if s.isdigit() else NUM_WORDS[s]


def keyword_read(text: str) -> dict:
    tx = text.lower()
    o: dict = {}
    if re.search(r"clinic|dental|dentist|physio|doctor|hospital|health|diagnos|pharma", tx):
        o["q0"] = 0
    elif re.search(r"\bca\b|chartered|account|audit|law|legal|advocate|consult", tx):
        o["q0"] = 1
    elif re.search(r"real ?estate|realty|propert|insur|travel|tour|stays", tx):
        o["q0"] = 2
    elif re.search(r"factory|workshop|manufactur|wood|electronic|fabricat|mill", tx):
        o["q0"] = 4
    elif re.search(r"shop|store|retail|boutique|bakery|salon|showroom", tx):
        o["q0"] = 3
    else:
        o["q0"] = None

    m = (re.search(NUM + r"\s*(?:\+\s*)?(?:staff|people|persons?|employees?|members?|workers?|colleagues|team)", tx)
         or re.search("team of " + NUM, tx) or re.search("staff of " + NUM, tx))
    n = _num(m.group(1)) if m else None
    o["q1"] = None if n is None else 0 if n <= 8 else 1 if n <= 15 else 2

    m = re.search(NUM + r"\s*(?:\+\s*)?(?:phones?|sims?|numbers?|lines?|mobiles?)", tx)
    ph = _num(m.group(1)) if m else None
    o["q2"] = None if ph is None else 0 if ph <= 1 else 1 if ph == 2 else 2

    if re.search(r"not sure|do ?n.t know|unsure", tx) and "gst" in tx:
        o["q3"] = 2
    elif "gst" in tx:
        o["q3"] = 1 if re.search(r"no gst|not have gst|n.t have (a )?gst|without gst|no gstin|gst (is )?(not|pending)", tx) else 0
    else:
        o["q3"] = None
    return o


def clean_answers(o: dict) -> dict:
    """Keep only valid integer answers; anything else becomes null."""
    out = {}
    for k, lim in LIMITS.items():
        v = o.get(k)
        out[k] = v if isinstance(v, int) and not isinstance(v, bool) and 0 <= v < lim else None
    return out


def _json_from(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?|```$", "", text, flags=re.M).strip()
    return json.loads(text)


async def _gemini(text: str, lang: str) -> str:
    model = settings.gemini_model
    gen: dict = {"responseMimeType": "application/json", "maxOutputTokens": 512}
    if re.search(r"gemini-2\.5-flash", model):
        gen["thinkingConfig"] = {"thinkingBudget": 0}
    async with httpx.AsyncClient(timeout=TIMEOUT) as c:
        r = await c.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            headers={"x-goog-api-key": settings.gemini_api_key},
            json={"systemInstruction": {"parts": [{"text": system_prompt(lang)}]},
                  "contents": [{"role": "user", "parts": [{"text": text}]}],
                  "generationConfig": gen})
        r.raise_for_status()
        parts = r.json()["candidates"][0]["content"]["parts"]
        return "".join(p.get("text", "") for p in parts)


async def _azure_openai(text: str, lang: str) -> str:
    url = (f"{settings.azure_openai_endpoint.rstrip('/')}/openai/deployments/"
           f"{settings.azure_openai_deployment}/chat/completions")
    async with httpx.AsyncClient(timeout=TIMEOUT) as c:
        r = await c.post(url, params={"api-version": settings.azure_openai_api_version},
                         headers={"api-key": settings.azure_openai_key},
                         json={"messages": [{"role": "system", "content": system_prompt(lang)},
                                            {"role": "user", "content": text}],
                               "response_format": {"type": "json_object"},
                               "temperature": 0.2, "max_tokens": 300})
        r.raise_for_status()
        return r.json()["choices"][0]["message"]["content"]


def ai_enabled() -> bool:
    p = settings.ai_provider
    return (p == "gemini" and bool(settings.gemini_api_key)) or (
        p == "azure_openai" and bool(settings.azure_openai_key and settings.azure_openai_endpoint
                                     and settings.azure_openai_deployment))


async def read_owner_text(text: str, lang: str) -> dict:
    """Returns {q0..q3, reply, mode}. mode is 'ai' or 'offline'."""
    safe = for_ai(text)[:600]
    if ai_enabled():
        try:
            raw = await (_gemini(safe, lang) if settings.ai_provider == "gemini" else _azure_openai(safe, lang))
            o = _json_from(raw)
            ans = clean_answers(o)
            if any(v is not None for v in ans.values()):
                return {**ans, "reply": str(o.get("reply") or "")[:400], "mode": "ai"}
        except Exception as e:  # network, quota or a bad answer: fall back, never stop the journey
            log.warning("AI advisor failed, using offline reader: %s", type(e).__name__)
    return {**clean_answers(keyword_read(text)), "reply": "", "mode": "offline"}
