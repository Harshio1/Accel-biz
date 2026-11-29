"""Advisor: turn the owner's own words into the four advisor answers.

AI is used only to understand language. It never names a product or a price: the rules engine
picks the bundle from the catalogue. If no AI is configured, or the call fails, the offline
keyword reader answers instead, so the journey never stops.

Answer codes (same as the app):
  q0 kind of business: 0 clinic/health, 1 CA/law/consulting, 2 realty/insurance/travel, 3 shop/retail, 4 factory/workshop
  q1 staff: 0 for 1-8, 1 for 9-15, 2 for 16+
  q2 phone numbers: 0 one, 1 two, 2 three or more
  q3 GST number: 0 yes, 1 no, 2 not sure
  q4 locations: 0 one, 1 two, 2 for 3-5, 3 for 6-10, 4 for 11+   (plus "sites", the exact number when said)
  needs: short words for anything specific asked for (cctv, whatsapp, wifi, ...); the app maps them to add-ons
"""
import asyncio
import json
import logging
import re

import httpx

from .config import settings
from .privacy import for_ai

log = logging.getLogger(__name__)

LANG_NAMES = {"en": "English", "hi": "Hindi", "mr": "Marathi", "ta": "Tamil", "kn": "Kannada",
              "gu": "Gujarati", "te": "Telugu", "bn": "Bengali", "pa": "Punjabi", "ml": "Malayalam"}
LIMITS = {"q0": 5, "q1": 3, "q2": 3, "q3": 3, "q4": 5}
SITE_BANDS = [(1, 1), (2, 2), (3, 5), (6, 10), (11, 10**6)]
TIMEOUT = httpx.Timeout(8.0)
_INT = {"type": "integer", "nullable": True}
ADVISOR_SCHEMA = {"type": "object", "properties": {
    "q0": _INT, "q1": _INT, "q2": _INT, "q3": _INT, "q4": _INT, "staff": _INT, "sites": _INT,
    "needs": {"type": "array", "items": {"type": "string"}}, "reply": {"type": "string"}},
    "required": ["q0", "q1", "q2", "q3", "q4", "staff", "sites", "needs", "reply"],
    "propertyOrdering": ["q0", "q1", "q2", "q3", "q4", "staff", "sites", "needs", "reply"]}


def system_prompt(lang: str) -> str:
    return (
        "You are the intake advisor for Accel Biz, a bundle of broadband, business SIMs, email, billing and "
        "security for small businesses in India (shops, offices, workshops and chains). Read the owner's message and return ONLY a JSON object, "
        "no markdown, with integer fields (or null when the message does not say):\n"
        "q0 kind of business: 0 clinic/health, 1 CA/law/consulting, 2 realty/insurance/travel, "
        "3 shop/retail/hotel/restaurant/salon, 4 factory/workshop/manufacturing\n"
        "q1 staff: 0 for 1-8 people, 1 for 9-15, 2 for 16 or more\n"
        "q2 phone numbers needed: 0 for one, 1 for two, 2 for three or more\n"
        "q3 has a GST number: 0 yes, 1 no, 2 not sure\n"
        "q4 number of locations (shops, branches, outlets, sites): 0 for one, 1 for two, 2 for 3-5, 3 for 6-10, 4 for 11 or more\n"
        "staff: the exact number of people working there if the message says it, else null\n"
        "sites: the exact number of locations if the message says it, else null\n"
        "needs: short words for anything specific they ask for (cctv, whatsapp, wifi, website, backup internet, "
        "sd-wan, toll-free, machine sensors, fleet, firewall), or an empty list\n"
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
    elif re.search(r"retail|\bshops?\b|\bstores?\b|showroom|boutique|bakery|salon|hotel|restaurant|cafe|kirana|supermarket|outlets", tx):
        o["q0"] = 3
    elif re.search(r"factory|workshop|manufactur|wood|electronic|fabricat|\bmill\b|plant", tx):
        o["q0"] = 4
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

    m = re.search(NUM + r"\s*(?:\+\s*)?(?:sites?|branch(?:es)?|outlets?|shops?|stores?|locations?|offices|hotels?|clinics|"
                  r"showrooms?|factories|units|properties|cafes?|restaurants?)", tx)
    st = _num(m.group(1)) if m else (1 if re.search(r"\b(single|one) (shop|store|office|location|outlet)\b", tx) else None)
    o["sites"] = st
    o["q4"] = None if st is None else next(i for i, (lo, hi) in enumerate(SITE_BANDS) if lo <= st <= hi)
    return o


def clean_answers(o: dict) -> dict:
    """Keep only valid integer answers; anything else becomes null."""
    out = {}
    for k, lim in LIMITS.items():
        v = o.get(k)
        out[k] = v if isinstance(v, int) and not isinstance(v, bool) and 0 <= v < lim else None
    def count(k):
        v = o.get(k)
        return v if isinstance(v, int) and not isinstance(v, bool) and 0 < v < 100000 else None
    out["sites"], out["emp"] = count("sites"), count("staff") or count("emp")
    # the bands follow from the exact numbers: rules, not the model, decide the band
    if out["sites"]:
        out["q4"] = next(i for i, (lo, hi) in enumerate(SITE_BANDS) if lo <= out["sites"] <= hi)
    if out["emp"]:
        out["q1"] = 0 if out["emp"] <= 8 else 1 if out["emp"] <= 15 else 2
    nd = o.get("needs")
    out["needs"] = [str(w)[:30] for w in nd[:10]] if isinstance(nd, list) else []
    return out


def _json_from(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?|```$", "", text, flags=re.M).strip()
    return json.loads(text)


async def generate(system: str, user: str, max_tokens: int = 512, as_json: bool = True, schema: dict | None = None,
                   timeout: float = 8.0, model: str | None = None) -> str:
    """One call to the configured AI service: system + user text -> text. Raises on failure."""
    async with httpx.AsyncClient(timeout=httpx.Timeout(timeout)) as c:
        if settings.ai_provider == "gemini":
            model = model or settings.gemini_model
            gen: dict = {"maxOutputTokens": max_tokens}
            if as_json:
                gen["responseMimeType"] = "application/json"
            if schema:
                gen["responseSchema"] = schema   # makes the model fill every field (Flash-Lite skips some otherwise)
            if re.search(r"gemini-2\.5-flash", model):
                gen["thinkingConfig"] = {"thinkingBudget": 0}
            elif re.search(r"gemini-[3-9]", model):
                gen["thinkingConfig"] = {"thinkingLevel": "minimal"}   # no long thinking needed: ~2.5 s instead of ~5 s
            r = await c.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                headers={"x-goog-api-key": settings.gemini_api_key},
                json={"systemInstruction": {"parts": [{"text": system}]},
                      "contents": [{"role": "user", "parts": [{"text": user}]}],
                      "generationConfig": gen})
            r.raise_for_status()
            try:
                parts = r.json()["candidates"][0]["content"]["parts"]
            except (KeyError, IndexError, ValueError):   # blocked or empty answer: let the next model try
                raise EmptyAnswer(model)
            text = "".join(p.get("text", "") for p in parts)
            if not text.strip():
                raise EmptyAnswer(model)
            return text
        url = (f"{settings.azure_openai_endpoint.rstrip('/')}/openai/deployments/"
               f"{settings.azure_openai_deployment}/chat/completions")
        body: dict = {"messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
                      "temperature": 0.2, "max_tokens": max_tokens}
        if as_json:
            body["response_format"] = {"type": "json_object"}
        r = await c.post(url, params={"api-version": settings.azure_openai_api_version},
                         headers={"api-key": settings.azure_openai_key}, json=body)
        r.raise_for_status()
        return r.json()["choices"][0]["message"]["content"]


class EmptyAnswer(Exception):
    """The AI service answered, but with no usable text."""


def gemini_models() -> list[str]:
    """The main model first, then the backups, without repeats."""
    names = [settings.gemini_model] + [m.strip() for m in settings.gemini_fallback_models.split(",")]
    return list(dict.fromkeys(m for m in names if m))


RETRYABLE = (429, 404, 500, 502, 503, 504)   # busy, over quota, model retired or unavailable


async def generate_retry(system: str, user: str, max_tokens: int = 512, as_json: bool = True, schema: dict | None = None,
                         timeout: float = 8.0, retry_slow: bool = False) -> str:
    """generate() with backups, all within one time budget so the app never waits too long.
    Gemini: if a model is busy, over its quota, slow, retired or gives an empty answer, the next model
    (each has its own quota) is tried. Other providers: one retry after a passing error."""
    loop = asyncio.get_running_loop()
    deadline = loop.time() + (timeout * 2 if retry_slow else timeout + 2.5)
    models = gemini_models() if settings.ai_provider == "gemini" else [None, None]
    last: Exception | None = None
    for i, model in enumerate(models):
        left = deadline - loop.time()
        if left < 1.5:
            break
        try:
            return await generate(system, user, max_tokens, as_json, schema, min(timeout, left), model=model)
        except httpx.HTTPStatusError as e:
            if e.response.status_code not in RETRYABLE:
                raise
            last = e
        except (httpx.TimeoutException, httpx.TransportError, EmptyAnswer) as e:
            last = e
        log.warning("AI model %s failed (%s), trying the next one", model or settings.ai_provider, type(last).__name__)
    raise last or TimeoutError("AI service did not answer in time")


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
            raw = await generate_retry(system_prompt(lang), safe, schema=ADVISOR_SCHEMA, timeout=6.0)
            o = _json_from(raw)
            ans = clean_answers(o)
            if any(ans[k] is not None for k in LIMITS):
                return {**ans, "reply": str(o.get("reply") or "")[:400], "mode": "ai"}
        except Exception as e:  # network, quota or a bad answer: fall back, never stop the journey
            log.warning("AI advisor failed, using offline reader: %s", type(e).__name__)
    return {**clean_answers(keyword_read(text)), "reply": "", "mode": "offline"}
