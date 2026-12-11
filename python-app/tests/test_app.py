import json
import re

import pytest
from fastapi.testclient import TestClient

from app import app


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.delenv("MKONE_ROUTER_URL", raising=False)
    monkeypatch.delenv("MKONE_ROUTER_TOKEN", raising=False)
    monkeypatch.setenv("MIRRORME_FALLBACK_MODE", "enabled")
    app.state.database_path = tmp_path / "test.db"
    with TestClient(app) as test_client:
        yield test_client


def start_session(client: TestClient) -> str:
    response = client.post("/login/start", follow_redirects=False)
    assert response.status_code == 303
    page = client.get("/mirrorme")
    assert page.status_code == 200
    match = re.search(r'name="c1-csrf" content="([^"]+)"', page.text)
    assert match
    return match.group(1)


def memory_payload(consent: bool = True):
    return {
        "name": "Marek",
        "location": "United Kingdom",
        "dream_goal": "Launch a verifiable Civilisation.One alpha",
        "milestone_90_days": "Complete one audited end-to-end demonstrator",
        "obstacle": "Too many disconnected prototypes",
        "consent": consent,
    }


def test_public_pages_and_navigation(client: TestClient):
    for path in ("/", "/api-keys", "/depin", "/thin-line-engine", "/login"):
        response = client.get(path)
        assert response.status_code == 200
        assert "Civilisation.One" in response.text
    home = client.get("/")
    assert home.text.count('class="primary-navigation"') == 1
    assert "The Thin Line Engine" in home.text


def test_mirrorme_requires_session(client: TestClient):
    response = client.get("/mirrorme", follow_redirects=False)
    assert response.status_code == 303
    assert response.headers["location"] == "/login"


def test_memory_requires_consent_and_csrf(client: TestClient):
    csrf = start_session(client)
    missing_csrf = client.post("/api/memory", json=memory_payload())
    assert missing_csrf.status_code == 403
    denied = client.post(
        "/api/memory",
        json=memory_payload(consent=False),
        headers={"x-csrf-token": csrf},
    )
    assert denied.status_code == 400


def test_end_to_end_goal_router_and_audit_export(client: TestClient):
    csrf = start_session(client)
    stored = client.post(
        "/api/memory",
        json=memory_payload(),
        headers={"x-csrf-token": csrf},
    )
    assert stored.status_code == 200
    assert stored.json()["revision"] == 1

    routed = client.post(
        "/api/mirrorme",
        json={"message": "Create a technical plan for this week"},
        headers={"x-csrf-token": csrf},
    )
    assert routed.status_code == 200
    result = routed.json()
    assert result["schema_version"] == "c1.mirrorme.router.response.v1"
    assert result["audit"]["authority"] == "ADVISORY_ONLY"
    assert result["audit"]["execution_performed"] is False
    assert result["audit"]["route"]["provider_mode"] == "local-rules"
    assert "Systems Engineer" in result["audit"]["route"]["selected_roles"]

    export = client.get("/api/audit/export")
    assert export.status_code == 200
    ledger = export.json()
    assert len(ledger["interactions"]) == 1
    assert ledger["interactions"][0]["audit"]["audit_id"] == result["audit"]["audit_id"]
    assert "attachment;" in export.headers["content-disposition"]


def test_memory_revision_and_forget(client: TestClient):
    csrf = start_session(client)
    headers = {"x-csrf-token": csrf}
    assert client.post("/api/memory", json=memory_payload(), headers=headers).json()["revision"] == 1
    revised = memory_payload()
    revised["obstacle"] = "Deployment configuration"
    assert client.post("/api/memory", json=revised, headers=headers).json()["revision"] == 2
    forgotten = client.delete("/api/memory", headers=headers)
    assert forgotten.status_code == 204
    page = client.get("/mirrorme")
    assert "Consent-based onboarding" in page.text


def test_health_and_editable_content_file(client: TestClient):
    response = client.get("/healthz")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    with open("content.json", encoding="utf-8") as content_file:
        content = json.load(content_file)
    assert [item["label"] for item in content["navigation"]] == [
        "Provider Routing",
        "DePIN",
        "The Thin Line Engine",
        "MirrorME",
    ]



class _FakeRouterResponse:
    def __init__(self, payload):
        self._body = json.dumps(payload).encode("utf-8")

    def read(self, *args):
        return self._body

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


def test_mirrorme_routes_only_through_mkone_router(client: TestClient, monkeypatch):
    """ADR-001: the Python app sends model calls to the MKONE router and nowhere else."""
    import app as app_module

    sent = []

    class FakeOpener:
        def open(self, request, timeout=None):
            sent.append(request)
            return _FakeRouterResponse(
                {
                    "schema_version": "c1.router.v1",
                    "outcome": "completed",
                    "output": {"text": "Routed reply"},
                    "replayed": False,
                    "receipt": {"receipt_ref": "rcpt_py", "selected_model_id": "ollama/llama3.2-3b"},
                }
            )

    monkeypatch.setattr(app_module.urllib.request, "build_opener", lambda *handlers: FakeOpener())
    monkeypatch.setenv("MKONE_ROUTER_URL", "https://router.example")
    monkeypatch.setenv("MKONE_ROUTER_TOKEN", "test-router-token-0123456789")
    csrf = start_session(client)
    assert client.post("/api/memory", json=memory_payload(), headers={"x-csrf-token": csrf}).status_code == 200

    routed = client.post(
        "/api/mirrorme",
        json={"message": "Create a technical plan for this week"},
        headers={"x-csrf-token": csrf},
    )
    assert routed.status_code == 200
    result = routed.json()
    assert result["message"] == "Routed reply"
    assert result["audit"]["route"]["provider_mode"] == "mkone-router"
    assert result["audit"]["route"]["model"] == "ollama/llama3.2-3b"
    assert len(sent) == 1
    assert sent[0].full_url == "https://router.example/v1/route"
    body = json.loads(sent[0].data)
    assert body["schema_version"] == "c1.router.v1"
    assert body["purpose"] == "mirrorme.chat"
    assert body["data_classification"] == "personal"
    assert client.get("/api/mirrorme/status").json()["routed_via"] == "mkone-router"


def test_router_config_rejects_unsafe_urls(monkeypatch):
    import app as app_module

    monkeypatch.setenv("MKONE_ROUTER_TOKEN", "test-router-token-0123456789")
    monkeypatch.setenv("MKONE_ROUTER_URL", "http://router.example")
    assert app_module.router_config() is None
    monkeypatch.setenv("MKONE_ROUTER_URL", "http://127.0.0.1:8787")
    assert app_module.router_config() == ("http://127.0.0.1:8787", "test-router-token-0123456789")
