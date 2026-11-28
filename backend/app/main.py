"""Accel Biz API.

One service with clear modules (events, orders, reference data, advisor, consent and documents).
It keeps no state in memory between requests. With Web PubSub holding the live connections and
Service Bus carrying events to them, it can run as many copies as traffic needs.

Run locally:  uvicorn app.main:app --reload --port 8000   (API docs at /docs)
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from starlette.concurrency import run_in_threadpool

from .advisor import ai_enabled
from . import docread
from .config import settings
from .db import Base, SessionLocal, engine
from .realtime import bus, hub
from .routers import events, journey, orders, reference
from .seed import seed_reference_data
from .storage import store

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with SessionLocal() as s:
        await seed_reference_data(s)
    try:
        await run_in_threadpool(store.ensure_container)
    except Exception as e:  # storage being down must not stop the API
        logging.getLogger(__name__).warning("Document storage unavailable: %s", type(e).__name__)
    await bus.start()
    yield
    await bus.close()
    await hub.close()
    await engine.dispose()


app = FastAPI(title="Accel Biz API", version="0.1.0", lifespan=lifespan,
              description="Backend for the Accel Biz customer app and company console.")
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_list, allow_credentials=False,
                   allow_methods=["GET", "POST", "DELETE"], allow_headers=["Content-Type", "X-Agent-Key"])

for r in (events.router, orders.router, reference.router, journey.router):
    app.include_router(r, prefix="/api")


@app.get("/api/health", tags=["health"])
async def health():
    db_ok = True
    try:
        async with SessionLocal() as s:
            await s.execute(text("select 1"))
    except Exception:
        db_ok = False
    return {"status": "ok" if db_ok else "degraded", "database": db_ok,
            "database_kind": engine.dialect.name, "realtime": hub.name, "live_clients": hub.count, "queue": bus.name,
            "ai": settings.ai_provider if ai_enabled() else "offline", "documents": store.enabled, "doc_reader": docread.enabled()}
