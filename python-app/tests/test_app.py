import json
import re

import pytest
from fastapi.testclient import TestClient

from app import app


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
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
        "API Keys",
        "DePIN",
        "The Thin Line Engine",
        "MirrorME",
    ]

