"""Phase C security, durability and provenance tests; physics is not validated here."""
import hashlib
import json
import sqlite3

import pytest
from fastapi.testclient import TestClient

from mirror_service import app, canonical, digest, worker_once


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("MIRROR_DB_PATH", str(tmp_path / "research.db"))
    monkeypatch.setenv("MIRROR_SOURCE_REVISION", "test-revision")
    entries = [
        {"sha256": hashlib.sha256(b"research-token-very-long").hexdigest(), "principal": "alice", "project": "labA", "role": "researcher"},
        {"sha256": hashlib.sha256(b"second-lab-secret-long").hexdigest(), "principal": "bob", "project": "labB", "role": "researcher"},
        {"sha256": hashlib.sha256(b"reader-token-very-long").hexdigest(), "principal": "read", "project": "labA", "role": "reader"},
    ]
    monkeypatch.setenv("MIRROR_TOKEN_HASHES_JSON", json.dumps(entries))
    with TestClient(app) as c:
        yield c


ALICE = {"Authorization": "Bearer research-token-very-long"}
BOB = {"Authorization": "Bearer second-lab-secret-long"}
READER = {"Authorization": "Bearer reader-token-very-long"}
GRAPH = {
    "schema_version": "mirror.study/1.1", "mode": "exploratory", "domain": "graph",
    "model_id": "path-3", "hypothesis": "Finite graph reference diagnostic",
    "payload": {"adjacency": [[0, 1, 0], [1, 0, 1], [0, 1, 0]], "times": [0.2, 1.0]},
}


def create(client, manifest=None, headers=None):
    response = client.post("/v1/studies", json=manifest or GRAPH, headers=headers or ALICE)
    assert response.status_code == 201, response.text
    return response.json()["study_id"]


def freeze(client, study_id):
    response = client.post(f"/v1/studies/{study_id}/freeze", headers=ALICE)
    assert response.status_code == 200, response.text
    return response.json()["manifest_sha256"]


def test_authentication_and_fail_closed(client, monkeypatch):
    assert client.get("/health/ready").status_code == 200
    assert client.post("/v1/studies", json=GRAPH).status_code == 401
    assert client.post("/v1/studies", json=GRAPH, headers={"Authorization": "Bearer wrong"}).status_code == 401
    assert client.post("/v1/studies", json=GRAPH, headers=READER).status_code == 403
    monkeypatch.delenv("MIRROR_TOKEN_HASHES_JSON")
    assert client.get("/health/ready").status_code == 503
    assert client.post("/v1/studies", json=GRAPH, headers=ALICE).status_code == 503


def test_projects_are_isolated(client):
    study_id = create(client)
    assert client.get(f"/v1/studies/{study_id}", headers=BOB).status_code == 404
    assert client.post(f"/v1/studies/{study_id}/freeze", headers=BOB).status_code == 404


def test_frozen_manifest_is_immutable_even_in_database(client, tmp_path):
    study_id = create(client)
    sha = freeze(client, study_id)
    assert freeze(client, study_id) == sha
    assert client.get(f"/v1/studies/{study_id}", headers=ALICE).json()["manifest_sha256"] == sha
    with sqlite3.connect(tmp_path / "research.db") as con:
        with pytest.raises(sqlite3.IntegrityError):
            con.execute("UPDATE studies SET manifest='{}' WHERE id=?", (study_id,))
        con.rollback()
        with pytest.raises(sqlite3.IntegrityError):
            con.execute("DELETE FROM studies WHERE id=?", (study_id,))


def test_validation_and_confirmatory_freeze_guards(client):
    invalid = dict(GRAPH, payload={"adjacency": [[0] * 33 for _ in range(33)], "times": [1]})
    assert client.post("/v1/studies", json=invalid, headers=ALICE).status_code == 422
    confirm = dict(GRAPH, mode="confirmatory")
    assert client.post("/v1/studies", json=confirm, headers=ALICE).status_code == 422


def test_submit_needs_freeze_and_idempotency(client):
    study_id = create(client)
    h = dict(ALICE, **{"Idempotency-Key": "unique-request-01"})
    assert client.post("/v1/jobs", params={"study_id": study_id}, headers=h).status_code == 409
    freeze(client, study_id)
    first = client.post("/v1/jobs", params={"study_id": study_id}, headers=h)
    second = client.post("/v1/jobs", params={"study_id": study_id}, headers=h)
    assert first.status_code == second.status_code == 202
    assert first.json()["job_id"] == second.json()["job_id"]
    assert second.json()["replayed"] is True
    other = create(client)
    freeze(client, other)
    assert client.post("/v1/jobs", params={"study_id": other}, headers=h).status_code == 409


def test_bounded_queue_enforced_atomically(client):
    study_id = create(client)
    freeze(client, study_id)
    for index in range(8):
        h = dict(ALICE, **{"Idempotency-Key": f"queue-request-{index:02d}"})
        assert client.post("/v1/jobs", params={"study_id": study_id}, headers=h).status_code == 202
    last = dict(ALICE, **{"Idempotency-Key": "queue-request-99"})
    assert client.post("/v1/jobs", params={"study_id": study_id}, headers=last).status_code == 429


def test_worker_receipt_and_tamper_detection(client, tmp_path):
    study_id = create(client)
    manifest_sha = freeze(client, study_id)
    h = dict(ALICE, **{"Idempotency-Key": "worker-job-0001"})
    job_id = client.post("/v1/jobs", params={"study_id": study_id}, headers=h).json()["job_id"]
    assert worker_once() == job_id
    assert client.get(f"/v1/jobs/{job_id}", headers=ALICE).json()["state"] == "COMPUTED"
    assert client.get(f"/v1/jobs/{job_id}", headers=BOB).status_code == 404
    output = client.get(f"/v1/results/{job_id}", headers=ALICE)
    assert output.status_code == 200, output.text
    record = output.json()
    assert record["receipt"]["manifest_sha256"] == manifest_sha
    assert record["receipt"]["signature_status"] == "unsigned"
    assert record["receipt"]["scientific_status"] == "computed_not_validated"
    assert record["receipt"]["source_revision"] == "test-revision"
    assert digest(canonical(record["result"])) == record["result_sha256"]
    assert digest(canonical(record["receipt"])) == record["receipt_sha256"]
    with sqlite3.connect(tmp_path / "research.db") as con:
        with pytest.raises(sqlite3.IntegrityError):
            con.execute("UPDATE results SET result_json='{}' WHERE job_id=?", (job_id,))


def test_no_job_when_worker_idle(client):
    assert worker_once() is None
