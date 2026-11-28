import os
import sys
import tempfile
from pathlib import Path

import pytest

# A throw-away SQLite database, AI and storage off: tests never touch the internet or Azure.
_tmp = tempfile.mkdtemp(prefix="accel_test_")
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{Path(_tmp) / 'test.db'}"
os.environ["AI_PROVIDER"] = "none"
os.environ["BLOB_CONNECTION_STRING"] = ""
os.environ["AGENT_API_KEY"] = ""
os.environ["WEBPUBSUB_CONNECTION_STRING"] = ""
os.environ["SERVICEBUS_CONNECTION_STRING"] = ""
os.environ["DOCINTEL_ENDPOINT"] = ""
os.environ["DOCINTEL_KEY"] = ""
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture(autouse=True)
def clean_journeys(client):
    client.delete("/api/events")
    yield
