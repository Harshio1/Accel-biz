"""AI writing for the app's language features, with the key kept on the server.

The app asks for one of four fixed tasks; the instructions (system prompts) live here, so the
endpoint cannot be used as a general-purpose chatbot on our key. Same rule as everywhere:
AI for language only. Prices, bundles and pass/fail come from the rules engine, and the app has
an offline fallback for every task.

  fix    a failed document check, explained in the owner's language
  qa     a question on the price screen, answered only from the plan data the app sends
  brief  what happened / what to say / next step, for the agent who takes a hand-off
  nudge  a WhatsApp come-back message with a resume link
"""
import time
from collections import defaultdict, deque

from .advisor import LANG_NAMES, generate_retry
from .privacy import for_ai


def _fix(lang: str) -> str:
    return ("You help a small-business owner in India fix a failed document check while signing up for Accel Biz (office broadband and phone lines). "
            f"Write in {lang}, in simple everyday words a shop owner would use. Write 2 or 3 short sentences that say what went wrong, "
            "then one line that starts with the next step to take. Use only the facts given: do not invent rules, numbers, deadlines, fees or documents. "
            "Keep tokens like {1} exactly as written. Never ask for ID numbers, phone numbers or personal details. Plain text, no markdown. "
            "You are Accel speaking TO the owner: address them as \"you\" and \"your\" (in Hindi use \"आप/आपका\", in Marathi \"तुम्ही/तुमचा\", in Tamil \"நீங்கள்/உங்கள்\"). "
            "Never write as the owner: never use \"I\", \"my\", \"me\" or \"we\" for the owner. "
            "Example of the right tone: \"Your electricity bill is 257 days old, and we can only accept one from the last 90 days. Next step: upload a bill from the last 3 months.\"")


def _qa(lang: str) -> str:
    return ("You are a helpful advisor answering a small-business owner's question about their Accel Biz plan. "
            f"Answer in {lang}, in at most 3 short sentences, in simple words, and give a clear practical answer. "
            "You may explain what a product is generally used for, from common knowledge (for example, a static IP is mostly needed "
            "to view CCTV cameras from outside, run a server, or connect to a VPN or a remote billing system). "
            "If they ask whether they need something, say who usually needs it and whether that fits a business like theirs (owner in DATA). Do not refuse. "
            "Every price, setup fee, install time, eligibility rule and product name must come from DATA only. Name the products you mention. "
            "Never offer discounts, never change the bundle or any price, never promise dates beyond the install days given. "
            "Set handoff to true only if the answer depends on facts about their own site, contract or account that you cannot know. "
            'Return ONLY JSON: {"answer": string, "products": [product ids], "handoff": boolean}.')


def _brief(lang: str) -> str:
    return ("You write a short brief for an Accel field agent or partner who is about to call a small-business owner whose sign-up needs a person. "
            "Use only the facts given. Keep tokens like {1} exactly as written. No ID numbers, no invented facts. "
            'Return ONLY JSON with English values: {"what": what happened, max 25 words; "say": the agent\'s first sentence on the call, warm, max 25 words; '
            '"next": the next step, max 20 words}.')


def _nudge(lang: str) -> str:
    return ("Write a WhatsApp message from Accel to a small-business owner who started signing up for Accel Biz office broadband and stopped. "
            f"Write in {lang}. At most 2 short, warm sentences. Start with the token {{NAME}}. Include the token {{LINK}} exactly once, where they tap to carry on. "
            "Say they do not need to start again. No prices, numbers, ID numbers or pressure. Plain text only.")


# task -> (instructions, max output tokens, JSON answer?, longest input accepted)
TASKS = {
    "fix": (_fix, 300, False, 3000),
    "qa": (_qa, 350, True, 16000),      # the plan and catalogue data come with the question
    "brief": (_brief, 300, True, 8000),
    "nudge": (_nudge, 200, False, 500),
}

# a small per-caller limit, so a leaked URL cannot burn the AI quota (one server copy: in memory is enough)
LIMIT, WINDOW = 30, 60.0
_calls: dict[str, deque] = defaultdict(deque)


def allowed(caller: str) -> bool:
    now, q = time.monotonic(), _calls[caller]
    while q and now - q[0] > WINDOW:
        q.popleft()
    if len(q) >= LIMIT:
        return False
    q.append(now)
    return True


async def write(task: str, lang_code: str, text: str) -> str:
    make, max_tokens, as_json, longest = TASKS[task]
    lang = LANG_NAMES.get(lang_code, "English")
    # Gemini usually answers in 3-4 s but sometimes spikes past 8 s: allow 12 s, and try once more if it was slow
    return await generate_retry(make(lang), for_ai(text)[:longest], max_tokens, as_json, timeout=12.0, retry_slow=True)
