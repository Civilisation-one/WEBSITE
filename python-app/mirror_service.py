"""MIRROR Phase C: isolated, fail-closed research API and durable bounded worker.

Run API: uvicorn mirror_service:app --host 127.0.0.1 --port 8101
Run worker separately: python -m mirror_service worker-once (schedule under a supervisor).
This is NOT MirrorME and never upgrades a computed result to validated physics.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
import sqlite3
import subprocess
import sys
from contextlib import asynccontextmanager, contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal
from uuid import uuid4

from fastapi import Depends, FastAPI, Header, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field

from mirror_ref import VERSION as ENGINE_VERSION

MAX_BODY = 32768
ALLOWED_PAYLOAD = {
    "quantum": {"hamiltonian", "initial_density", "observables", "reference_density", "reference_scales", "duration", "start", "hbar", "degeneracy_tol"},
    "lattice": {"initial", "lam", "kappa", "threshold", "steps", "noise_kind", "noise_sigma", "seed"},
    "graph": {"adjacency", "times"},
}
REQUIRED_PAYLOAD = {
    "quantum": {"hamiltonian", "initial_density", "observables", "reference_density", "reference_scales", "duration"},
    "lattice": {"initial", "lam", "kappa", "threshold", "steps"},
    "graph": {"adjacency", "times"},
}


def canonical(obj: Any) -> str:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False)


def digest(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


class Manifest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    schema_version: Literal["mirror.study/1.1"] = "mirror.study/1.1"
    mode: Literal["exploratory", "confirmatory"]
    domain: Literal["quantum", "lattice", "graph"]
    model_id: str = Field(min_length=1, max_length=100)
    payload: dict[str, Any]
    reference_id: str | None = Field(default=None, max_length=128)
    control_ids: list[str] = Field(default_factory=list, max_length=32)
    observable_ids: list[str] = Field(default_factory=list, max_length=32)
    hypothesis: str = Field(min_length=1, max_length=1000)


def validate_manifest(m: Manifest) -> str:
    raw = canonical(m.model_dump(mode="json"))
    if len(raw.encode("utf-8")) > MAX_BODY:
        raise HTTPException(422, "study exceeds the 32 KiB manifest budget")
    keys = set(m.payload)
    if not REQUIRED_PAYLOAD[m.domain] <= keys or not keys <= ALLOWED_PAYLOAD[m.domain]:
        raise HTTPException(422, "missing or unsupported domain parameters")
    if m.mode == "confirmatory" and (not m.reference_id or not m.control_ids or not m.observable_ids):
        raise HTTPException(422, "confirmatory studies require reference, controls and observables")
    if len(set(m.control_ids)) != len(m.control_ids) or len(set(m.observable_ids)) != len(m.observable_ids):
        raise HTTPException(422, "duplicate control or observable identifiers")
    p = m.payload
    try:
        if m.domain == "quantum":
            n = len(p["hamiltonian"])
            valid = 1 <= n <= 16 and len(p["initial_density"]) == n and len(p["reference_density"]) == n
            valid = valid and 0 < float(p["duration"]) <= 10000 and len(p["observables"]) <= 16
            valid = valid and set(p["observables"]) == set(p["reference_scales"])
        elif m.domain == "lattice":
            valid = 4 <= len(p["initial"]) <= 256 and 0 <= int(p["steps"]) <= 2000
            valid = valid and int(p["steps"]) == p["steps"]
        else:
            n = len(p["adjacency"])
            valid = 2 <= n <= 32 and all(len(row) == n for row in p["adjacency"])
            valid = valid and 1 <= len(p["times"]) <= 64
    except (KeyError, ValueError, TypeError, OverflowError):
        valid = False
    if not valid:
        raise HTTPException(422, "invalid or excessive model dimensions/window")
    return raw


SCHEMA = """
CREATE TABLE IF NOT EXISTS studies (
  id TEXT PRIMARY KEY, project TEXT NOT NULL, creator TEXT NOT NULL,
  manifest TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('DRAFT','FROZEN')),
  manifest_sha TEXT, created_at TEXT NOT NULL, frozen_at TEXT
);
CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY, study_id TEXT NOT NULL REFERENCES studies(id),
  project TEXT NOT NULL, creator TEXT NOT NULL, idempotency_key TEXT NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('QUEUED','RUNNING','COMPUTED','FAILED')),
  created_at TEXT NOT NULL, started_at TEXT, finished_at TEXT, error_code TEXT,
  UNIQUE(project,creator,idempotency_key)
);
CREATE TABLE IF NOT EXISTS results (
  job_id TEXT PRIMARY KEY REFERENCES jobs(id), result_json TEXT NOT NULL,
  result_sha TEXT NOT NULL, receipt_json TEXT NOT NULL, receipt_sha TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS frozen_immutable BEFORE UPDATE ON studies
 WHEN OLD.state='FROZEN' BEGIN SELECT RAISE(ABORT,'frozen study immutable'); END;
CREATE TRIGGER IF NOT EXISTS studies_no_delete BEFORE DELETE ON studies
 BEGIN SELECT RAISE(ABORT,'study deletion disabled'); END;
CREATE TRIGGER IF NOT EXISTS receipts_no_update BEFORE UPDATE ON results
 BEGIN SELECT RAISE(ABORT,'result immutable'); END;
CREATE TRIGGER IF NOT EXISTS receipts_no_delete BEFORE DELETE ON results
 BEGIN SELECT RAISE(ABORT,'result deletion disabled'); END;
"""


def db_path() -> Path:
    value = os.environ.get("MIRROR_DB_PATH", "").strip()
    if not value:
        raise RuntimeError("MIRROR_DB_PATH is required")
    return Path(value).expanduser().resolve()


def initialize() -> None:
    path = db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(path, timeout=10) as connection:
        connection.execute("PRAGMA journal_mode=WAL")
        connection.execute("PRAGMA foreign_keys=ON")
        connection.executescript(SCHEMA)


@contextmanager
def connection():
    con = sqlite3.connect(db_path(), timeout=10, isolation_level=None)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys=ON")
    con.execute("PRAGMA busy_timeout=10000")
    try:
        yield con
    finally:
        con.close()


def credentials() -> list[dict[str, str]]:
    try:
        entries = json.loads(os.environ["MIRROR_TOKEN_HASHES_JSON"])
        if not isinstance(entries, list) or not entries:
            raise ValueError()
        for item in entries:
            if (not isinstance(item, dict) or not re.fullmatch(r"[0-9a-f]{64}", item["sha256"])
                    or item["role"] not in {"reader", "researcher", "reviewer", "operator"}
                    or not re.fullmatch(r"[a-zA-Z0-9_-]{1,64}", item["project"])
                    or not re.fullmatch(r"[a-zA-Z0-9_-]{1,64}", item["principal"])):
                raise ValueError()
        return entries
    except (KeyError, TypeError, ValueError, json.JSONDecodeError):
        raise HTTPException(503, "authentication not configured") from None


def authenticate(authorization: str | None = Header(default=None)) -> dict[str, str]:
    entries = credentials()  # Misconfiguration fails closed even when no header is supplied.
    if not authorization or not authorization.startswith("Bearer ") or len(authorization) > 512:
        raise HTTPException(401, "bearer token required", headers={"WWW-Authenticate": "Bearer"})
    token = authorization[7:]
    if not token:
        raise HTTPException(401, "bearer token required")
    candidate = digest(token)
    for item in entries:
        if hmac.compare_digest(candidate, item["sha256"]):
            return {"principal": item["principal"], "project": item["project"], "role": item["role"]}
    raise HTTPException(401, "invalid bearer token", headers={"WWW-Authenticate": "Bearer"})


def require_write(user: dict[str, str]) -> None:
    if user["role"] not in {"researcher", "operator"}:
        raise HTTPException(403, "insufficient role")


def study(con: sqlite3.Connection, study_id: str, project: str):
    record = con.execute("SELECT * FROM studies WHERE id=? AND project=?", (study_id, project)).fetchone()
    if record is None:
        raise HTTPException(404, "study not found")
    return record


@asynccontextmanager
async def lifespan(_: FastAPI):
    if os.environ.get("MIRROR_DB_PATH"):
        initialize()
    yield


app = FastAPI(title="MIRROR Research Service", version="0.2.0", lifespan=lifespan,
              docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/health/live")
def live():
    return {"status": "alive"}


@app.get("/health/ready")
def ready(response: Response):
    try:
        credentials()
        with connection() as con:
            con.execute("SELECT 1 FROM studies LIMIT 1")
    except (RuntimeError, sqlite3.Error, HTTPException):
        response.status_code = 503
        return {"status": "not_ready"}
    return {"status": "ready"}


@app.post("/v1/studies", status_code=201)
def create_study(manifest: Manifest, user: dict[str, str] = Depends(authenticate)):
    require_write(user)
    raw = validate_manifest(manifest)
    study_id = uuid4().hex
    with connection() as con, con:
        con.execute("INSERT INTO studies(id,project,creator,manifest,state,created_at) VALUES(?,?,?,?,?,?)",
                    (study_id, user["project"], user["principal"], raw, "DRAFT", now()))
    return {"study_id": study_id, "state": "DRAFT"}


@app.get("/v1/studies/{study_id}")
def get_study(study_id: str, user: dict[str, str] = Depends(authenticate)):
    with connection() as con:
        row = study(con, study_id, user["project"])
        return {"study_id": row["id"], "state": row["state"], "manifest": json.loads(row["manifest"]),
                "manifest_sha256": row["manifest_sha"], "frozen_at": row["frozen_at"]}


@app.post("/v1/studies/{study_id}/freeze")
def freeze(study_id: str, user: dict[str, str] = Depends(authenticate)):
    require_write(user)
    with connection() as con:
        try:
            con.execute("BEGIN IMMEDIATE")
            row = study(con, study_id, user["project"])
            if row["creator"] != user["principal"] and user["role"] != "operator":
                raise HTTPException(403, "only study owner or operator may freeze")
            if row["state"] == "DRAFT":
                raw = validate_manifest(Manifest.model_validate_json(row["manifest"]))
                sha = digest(raw)
                con.execute("UPDATE studies SET state='FROZEN',manifest_sha=?,frozen_at=? WHERE id=?",
                            (sha, now(), study_id))
            else:
                sha = row["manifest_sha"]
            con.commit()
        except BaseException:
            con.rollback()
            raise
    return {"study_id": study_id, "state": "FROZEN", "manifest_sha256": sha}


@app.post("/v1/jobs", status_code=202)
def submit(study_id: str, idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
           user: dict[str, str] = Depends(authenticate)):
    require_write(user)
    if not idempotency_key or not re.fullmatch(r"[A-Za-z0-9_.-]{8,128}", idempotency_key):
        raise HTTPException(422, "Idempotency-Key must be 8..128 safe characters")
    with connection() as con:
        try:
            con.execute("BEGIN IMMEDIATE")
            row = study(con, study_id, user["project"])
            if row["state"] != "FROZEN":
                raise HTTPException(409, "study must be frozen before execution")
            previous = con.execute("SELECT id,study_id,state FROM jobs WHERE project=? AND creator=? AND idempotency_key=?",
                                   (user["project"], user["principal"], idempotency_key)).fetchone()
            if previous:
                if previous["study_id"] != study_id:
                    raise HTTPException(409, "idempotency key already used for another study")
                con.commit()
                return {"job_id": previous["id"], "state": previous["state"], "replayed": True}
            pending = con.execute("SELECT COUNT(*) FROM jobs WHERE state IN ('QUEUED','RUNNING')").fetchone()[0]
            project_pending = con.execute("SELECT COUNT(*) FROM jobs WHERE project=? AND state IN ('QUEUED','RUNNING')",
                                          (user["project"],)).fetchone()[0]
            if pending >= 32 or project_pending >= 8:
                raise HTTPException(429, "bounded compute queue is full")
            job_id = uuid4().hex
            con.execute("INSERT INTO jobs(id,study_id,project,creator,idempotency_key,state,created_at) VALUES(?,?,?,?,?,?,?)",
                        (job_id,study_id,user["project"],user["principal"],idempotency_key,"QUEUED",now()))
            con.commit()
        except BaseException:
            con.rollback()
            raise
    return {"job_id": job_id, "state": "QUEUED", "replayed": False}


@app.get("/v1/jobs/{job_id}")
def get_job(job_id: str, user: dict[str, str] = Depends(authenticate)):
    with connection() as con:
        row = con.execute("SELECT * FROM jobs WHERE id=? AND project=?", (job_id, user["project"])).fetchone()
        if not row:
            raise HTTPException(404, "job not found")
        return {"job_id": job_id, "study_id": row["study_id"], "state": row["state"],
                "created_at": row["created_at"], "started_at": row["started_at"],
                "finished_at": row["finished_at"], "error_code": row["error_code"]}


@app.get("/v1/results/{job_id}")
def get_result(job_id: str, user: dict[str, str] = Depends(authenticate)):
    with connection() as con:
        row = con.execute("SELECT r.* FROM results r JOIN jobs j ON j.id=r.job_id WHERE j.id=? AND j.project=?",
                          (job_id, user["project"])).fetchone()
        if not row:
            raise HTTPException(404, "result not found")
        if digest(row["result_json"]) != row["result_sha"] or digest(row["receipt_json"]) != row["receipt_sha"]:
            raise HTTPException(409, "artifact integrity check failed")
        receipt = json.loads(row["receipt_json"])
        if receipt["result_sha256"] != row["result_sha"]:
            raise HTTPException(409, "receipt does not match result")
        return {"job_id": job_id, "result": json.loads(row["result_json"]),
                "result_sha256": row["result_sha"], "receipt": receipt,
                "receipt_sha256": row["receipt_sha"]}


def run_manifest(raw: str) -> dict[str, Any]:
    from mirror_ref import graph_reference, lattice_reference, quantum_reference
    m = Manifest.model_validate_json(raw)
    validate_manifest(m)
    if m.domain == "quantum":
        return quantum_reference(**m.payload)
    if m.domain == "lattice":
        return lattice_reference(**m.payload)
    return graph_reference(**m.payload)


def worker_once() -> str | None:
    """One atomic claim; external process supervisor schedules calls. Crash leaves RUNNING for operator review."""
    initialize()
    with connection() as con:
        try:
            con.execute("BEGIN IMMEDIATE")
            if con.execute("SELECT COUNT(*) FROM jobs WHERE state='RUNNING'").fetchone()[0] >= 2:
                con.commit()
                return None
            row = con.execute("SELECT j.id,s.manifest,s.manifest_sha FROM jobs j JOIN studies s ON s.id=j.study_id "
                              "WHERE j.state='QUEUED' ORDER BY j.created_at,j.id LIMIT 1").fetchone()
            if row is None:
                con.commit()
                return None
            con.execute("UPDATE jobs SET state='RUNNING',started_at=? WHERE id=?", (now(),row["id"]))
            con.commit()
        except BaseException:
            con.rollback()
            raise
    job_id = row["id"]
    try:
        if digest(row["manifest"]) != row["manifest_sha"]:
            raise ValueError("manifest digest mismatch")
        child_env = {"PATH": os.environ.get("PATH", ""), "PYTHONPATH": str(Path(__file__).parent),
                     "PYTHONUNBUFFERED": "1"}
        process = subprocess.run([sys.executable, str(Path(__file__).resolve()), "execute"],
                                 input=row["manifest"], text=True, capture_output=True, timeout=30,
                                 env=child_env, check=True)
        if len(process.stdout) > 1_000_000:
            raise ValueError("result exceeded output limit")
        result_json = canonical(json.loads(process.stdout))
        result_sha = digest(result_json)
        receipt = {"schema_version":"mirror.receipt/1", "manifest_sha256":row["manifest_sha"],
                   "result_sha256":result_sha, "engine_version":ENGINE_VERSION,
                   "source_revision":os.environ.get("MIRROR_SOURCE_REVISION", "unrecorded"),
                   "signature_status":"unsigned", "scientific_status":"computed_not_validated"}
        receipt_json = canonical(receipt)
        with connection() as con, con:
            con.execute("INSERT INTO results(job_id,result_json,result_sha,receipt_json,receipt_sha) VALUES(?,?,?,?,?)",
                        (job_id,result_json,result_sha,receipt_json,digest(receipt_json)))
            con.execute("UPDATE jobs SET state='COMPUTED',finished_at=? WHERE id=?", (now(),job_id))
    except (ValueError, subprocess.SubprocessError, TypeError, RuntimeError, OverflowError):
        with connection() as con, con:
            con.execute("UPDATE jobs SET state='FAILED',finished_at=?,error_code='COMPUTATION_OR_INTEGRITY_FAILURE' WHERE id=?",
                        (now(),job_id))
    return job_id


if __name__ == "__main__":
    if len(sys.argv) == 2 and sys.argv[1] == "execute":
        try:
            print(canonical(run_manifest(sys.stdin.read(MAX_BODY + 1))))
        except Exception:
            sys.exit(2)  # Never publish exceptions or secrets to result artifacts.
    elif len(sys.argv) == 2 and sys.argv[1] == "worker-once":
        print(worker_once() or "idle")
    else:
        raise SystemExit("Usage: python -m mirror_service [worker-once|execute]")
