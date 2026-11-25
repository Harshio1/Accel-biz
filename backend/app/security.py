"""Who may call staff-only endpoints (consent register, moving an order forward, demo reset).

Locally the check is off. Set AGENT_API_KEY and the console must send it in the X-Agent-Key
header. On Azure this is replaced by Microsoft Entra ID sign-in with roles (agent, partner,
manager), so a partner sees only their own leads.
"""
import hmac

from fastapi import Header, HTTPException

from .config import settings


def require_agent(x_agent_key: str | None = Header(default=None)) -> None:
    key = settings.agent_api_key
    if key and not (x_agent_key and hmac.compare_digest(x_agent_key, key)):
        raise HTTPException(status_code=401, detail="Staff sign-in required")
