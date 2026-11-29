from app.advisor import keyword_read
from app.privacy import for_ai

ACTIVE_GSTIN = "32TTNXB7384T1ZW"  # first row of the mock registry, Active


def ev(i, type_, case="K03", data=None, ts="2026-07-15T10:00:00.000Z"):
    return {"id": f"evt_test_{i}", "ts": ts, "caseId": case, "sessionId": "s_test", "type": type_,
            "lang": "English", "advisorMode": "tap", "data": data or {}}


def test_health(client):
    h = client.get("/api/health").json()
    assert h["status"] == "ok" and h["database"] is True and h["ai"] == "offline"


def test_catalogue_has_25_products_with_rules(client):
    cat = client.get("/api/catalogue").json()
    assert len(cat) == 25
    p03 = next(p for p in cat if p["productId"] == "P03")
    assert p03["cityTiers"] == [1] and p03["requiresGstin"] is True and p03["minEmployees"] == 5


def test_gstin_lookup(client):
    r = client.get(f"/api/kyc/gstin/{ACTIVE_GSTIN.lower()}").json()
    assert r["formatOk"] and r["checksumOk"] and r["found"] and r["active"]
    assert r["legalName"] == "Balaji Dental Care LLP"
    bad = client.get("/api/kyc/gstin/32TTNXB7384T1ZX").json()  # last character changed
    assert bad["formatOk"] and not bad["checksumOk"] and not bad["found"]
    assert client.get("/api/kyc/gstin/HELLO").json()["formatOk"] is False


def test_gstin_lookup_reports_cancelled(client):
    import csv
    from pathlib import Path
    rows = csv.DictReader(open(Path(__file__).parent.parent / "data" / "mock_gstin_registry.csv", encoding="utf-8"))
    cancelled = next(r["gstin"] for r in rows if r["status"] == "Cancelled")
    r = client.get(f"/api/kyc/gstin/{cancelled}").json()
    assert r["found"] and not r["active"] and r["status"] == "Cancelled"


def test_udyam_lookup(client):
    assert client.get("/api/kyc/udyam/UDYAM-KL-00-3078801").json()["enterpriseName"] == "Balaji Dental Care LLP"
    assert client.get("/api/kyc/udyam/UDYAM-KL-00-0000000").json()["found"] is False


def test_journey_events_build_lead_consent_and_order(client):
    r = client.post("/api/events", json=[
        ev(1, "journey_started", data={"business": "Ganesh Woodcraft", "city": "Nagpur", "staff": 15,
                                       "leadScore": 9.1, "leadTier": "Medium"}),
        ev(2, "consent_given", data={"purpose": "Verify this business", "noticeVersion": "v1", "language": "Hindi"}),
        ev(3, "order_placed", data={"bundle": "Office Standard", "monthlyPrice": 4337, "installSlot": "2026-07-22"}),
    ]).json()
    assert r["accepted"] == 3 and r["skipped"] == 0
    token = next(x["trackingToken"] for x in r["results"] if "trackingToken" in x)
    assert len(token) >= 16

    t = client.get(f"/api/track/{token}").json()
    assert t["status"] == "placed" and t["bundle"] == "Office Standard" and t["monthlyPrice"] == 4337
    assert [s["done"] for s in t["steps"]] == [True, False, False, False, False]

    c = client.get("/api/consents", params={"caseId": "K03"}).json()
    assert c[0]["action"] == "given" and c[0]["language"] == "Hindi"

    f = client.get("/api/metrics/funnel").json()
    assert f["journeys"] == 1 and f["reached"]["ordered"] == 1


def test_resent_events_are_skipped(client):
    first = client.post("/api/events", json=ev(10, "journey_started")).json()
    again = client.post("/api/events", json=[ev(10, "journey_started"), ev(11, "advisor_answered")]).json()
    assert first["accepted"] == 1 and again["accepted"] == 1 and again["skipped"] == 1
    assert len(client.get("/api/events").json()) == 2


def test_same_order_is_not_created_twice(client):
    a = client.post("/api/events", json=ev(20, "order_placed", data={"bundle": "Office Lite", "monthlyPrice": 2222})).json()
    b = client.post("/api/events", json=ev(21, "order_placed", data={"bundle": "Office Lite", "monthlyPrice": 2222})).json()
    assert a["results"][0]["trackingToken"] == b["results"][0]["trackingToken"]


def test_identifiers_are_masked_in_stored_events(client):
    client.post("/api/events", json=ev(30, "doc_checked", data={"reason": f"GSTIN {ACTIVE_GSTIN} not active",
                                                                 "u": "UDYAM-KL-00-3078801"}))
    stored = client.get("/api/events").json()[0]["data"]
    assert ACTIVE_GSTIN not in stored["reason"] and stored["reason"].startswith("GSTIN 32")
    assert "3078801" not in stored["u"]


def test_order_moves_forward_and_tells_the_console(client):
    r = client.post("/api/events", json=ev(40, "order_placed", data={"bundle": "Office Plus", "monthlyPrice": 10775})).json()
    token = r["results"][0]["trackingToken"]
    with client.websocket_connect("/api/events/stream") as ws:
        t = client.post(f"/api/orders/{token}/advance").json()
        msg = ws.receive_json()
    assert t["status"] == "docs_approved" and t["steps"][1]["done"]
    assert msg["kind"] == "event" and msg["event"]["type"] == "order_status" and msg["event"]["caseId"] == "K03"
    for _ in range(3):
        client.post(f"/api/orders/{token}/advance")
    assert client.get(f"/api/track/{token}").json()["status"] == "live"
    assert client.post(f"/api/orders/{token}/advance").status_code == 409


def test_unknown_tracking_link(client):
    assert client.get("/api/track/not-a-real-token").status_code == 404


def test_live_stream_receives_new_events(client):
    with client.websocket_connect("/api/events/stream") as ws:
        client.post("/api/events", json=ev(50, "verified", case="K08"))
        msg = ws.receive_json()
    assert msg["event"]["id"] == "evt_test_50" and msg["event"]["caseId"] == "K08"


def test_documents_need_consent_first(client):
    r = client.post("/api/documents/upload-url", json={"caseId": "K02", "docType": "gst"})
    assert r.status_code == 409
    client.post("/api/events", json=ev(60, "consent_given", case="K02"))
    r = client.post("/api/documents/upload-url", json={"caseId": "K02", "docType": "gst"})
    assert r.status_code == 503  # consent ok; storage is switched off in tests
    client.post("/api/events", json=ev(61, "consent_withdrawn", case="K02", ts="2026-07-15T10:05:00.000Z"))
    assert client.post("/api/documents/upload-url", json={"caseId": "K02", "docType": "gst"}).status_code == 409
    assert [c["action"] for c in client.get("/api/consents", params={"caseId": "K02"}).json()] == ["withdrawn", "given"]


def test_bad_events_are_rejected(client):
    assert client.post("/api/events", json={**ev(70, "x"), "type": "Bad Type!"}).status_code == 422
    assert client.post("/api/events", json=ev(71, "big", data={"x": "a" * 9000})).status_code == 413


def test_advisor_offline_reader(client):
    r = client.post("/api/advisor/read", json={"text": "We are a dental clinic with 12 staff, need 2 phones and we have GST",
                                               "lang": "hi"}).json()
    assert r == {"q0": 0, "q1": 1, "q2": 1, "q3": 0, "q4": None, "sites": None, "emp": None, "needs": [], "reply": "", "mode": "offline"}


def test_keyword_reader_cases():
    assert keyword_read("Small bakery, team of five, no GST yet")["q0"] == 3
    assert keyword_read("Small bakery, team of five, no GST yet")["q1"] == 0
    assert keyword_read("Small bakery, team of five, no GST yet")["q3"] == 1
    assert keyword_read("textile factory with 40 workers and 5 sims")["q0"] == 4
    assert keyword_read("textile factory with 40 workers and 5 sims")["q1"] == 2
    assert keyword_read("textile factory with 40 workers and 5 sims")["q2"] == 2
    assert keyword_read("not sure about GST")["q3"] == 2


def test_text_sent_to_ai_has_no_numbers():
    s = for_ai("My number is 98765 43210, gstin 32ttnxb7384t1zw, aadhaar 1234 5678 9012, PAN abcde1234f")
    for secret in ("98765", "43210", "32ttnxb7384t1zw", "1234 5678 9012", "abcde1234f"):
        assert secret not in s.lower()


def test_advisor_reads_locations_and_segment():
    o = keyword_read("We run an electronics retail chain with 11 stores and 44 staff, GST registered")
    assert o["q0"] == 3 and o["sites"] == 11 and o["q4"] == 4 and o["q1"] == 2
    o = keyword_read("Furniture workshop, 15 workers")
    assert o["q0"] == 4 and o["q4"] is None


def test_ai_write_is_off_without_a_key(client):
    r = client.post("/api/ai/write", json={"task": "qa", "text": "Do I need a static IP?", "lang": "en"})
    assert r.status_code == 503


def test_ai_write_only_fixed_tasks(client):
    r = client.post("/api/ai/write", json={"task": "anything", "text": "write me a poem", "lang": "en"})
    assert r.status_code == 422


def test_ai_write_uses_server_prompt_and_masks(client, monkeypatch):
    from app import advisor, ai_write
    seen = {}

    async def fake(system, user, max_tokens=512, as_json=True, **kw):
        seen.update(system=system, user=user, as_json=as_json)
        return '{"answer": "ok", "products": [], "handoff": false}'
    monkeypatch.setattr(advisor.settings, "ai_provider", "gemini")
    monkeypatch.setattr(advisor.settings, "gemini_api_key", "test")
    monkeypatch.setattr(ai_write, "generate_retry", fake)
    r = client.post("/api/ai/write", json={"task": "qa", "text": "Call me on 9876543210, do I need Wi-Fi?", "lang": "hi"})
    assert r.status_code == 200 and r.json()["mode"] == "ai"
    assert "Answer in Hindi" in seen["system"] and "9876543210" not in seen["user"] and seen["as_json"]


def test_live_feed_without_azure_falls_back_to_this_server(client):
    h = client.get("/api/health").json()
    assert h["realtime"] == "local" and h["queue"] == "direct"
    assert client.get("/api/events/negotiate").json() == {"url": None, "realtime": "local"}


def test_saved_event_reaches_an_open_console(client):
    with client.websocket_connect("/api/events/stream") as ws:
        client.post("/api/events", json=[ev(901, "advisor_answered")])
        msg = ws.receive_json()
    assert msg["kind"] == "event" and msg["event"]["id"] == "evt_test_901"


def test_queue_send_failure_still_reaches_the_console(client):
    """If Service Bus cannot be reached, the request broadcasts directly: nothing is lost."""
    from app.realtime import bus

    class Broken:
        async def send_messages(self, m):
            raise ConnectionError("queue down")

    bus._sender, before = Broken(), bus.fallbacks
    try:
        with client.websocket_connect("/api/events/stream") as ws:
            client.post("/api/events", json=[ev(902, "stalled")])
            msg = ws.receive_json()
    finally:
        bus._sender = None
    assert msg["event"]["id"] == "evt_test_902" and bus.fallbacks == before + 1


def test_cloud_reader_needs_consent_and_is_off_without_azure(client):
    img = b"fake-jpeg-bytes"
    r = client.post("/api/kyc/read?caseId=K09&slot=gst", content=img, headers={"Content-Type": "application/octet-stream"})
    assert r.status_code == 409                       # no consent yet: the photo is not read
    client.post("/api/events", json=[ev(950, "consent_given", case="K09", data={"purpose": "Verify", "noticeVersion": "v1"})])
    r = client.post("/api/kyc/read?caseId=K09&slot=gst", content=img, headers={"Content-Type": "application/octet-stream"})
    assert r.status_code == 503                       # consent given, but no Document Intelligence on a laptop
    assert client.post("/api/kyc/read?caseId=K09&slot=passport", content=img).status_code == 422
    assert client.get("/api/health").json()["doc_reader"] is False


def test_gemini_backup_model_answers_when_main_is_busy(monkeypatch):
    """Main model over quota (429): the next model on the list answers, within one time budget."""
    import asyncio
    import httpx
    from app import advisor
    monkeypatch.setattr(advisor.settings, "ai_provider", "gemini")
    monkeypatch.setattr(advisor.settings, "gemini_model", "main-model")
    monkeypatch.setattr(advisor.settings, "gemini_fallback_models", "backup-a,backup-b")
    tried = []

    async def fake(system, user, max_tokens=512, as_json=True, schema=None, timeout=8.0, model=None):
        tried.append(model)
        if model == "main-model":
            req = httpx.Request("POST", "https://example.invalid")
            raise httpx.HTTPStatusError("busy", request=req, response=httpx.Response(429, request=req))
        if model == "backup-a":
            raise advisor.EmptyAnswer(model)
        return "ok from " + model

    monkeypatch.setattr(advisor, "generate", fake)
    assert asyncio.run(advisor.generate_retry("s", "u", timeout=6.0)) == "ok from backup-b"
    assert tried == ["main-model", "backup-a", "backup-b"]


def test_gemini_non_retryable_error_is_not_retried(monkeypatch):
    import asyncio
    import httpx
    import pytest
    from app import advisor
    monkeypatch.setattr(advisor.settings, "ai_provider", "gemini")
    calls = []

    async def fake(*a, model=None, **k):
        calls.append(model)
        req = httpx.Request("POST", "https://example.invalid")
        raise httpx.HTTPStatusError("bad key", request=req, response=httpx.Response(403, request=req))

    monkeypatch.setattr(advisor, "generate", fake)
    with pytest.raises(httpx.HTTPStatusError):
        asyncio.run(advisor.generate_retry("s", "u"))
    assert len(calls) == 1
