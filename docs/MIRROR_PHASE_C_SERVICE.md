# MIRROR Phase C — Authenticated Registry, Bounded Jobs, Hash Receipts

**Status:** implementation candidate, separate FastAPI process; not deployed and not an experimentally validated scar detector. This service is distinct from MirrorME, QID, and the public Next.js application. Mathematical definitions are in `MIRROR_Full_Stack_Specification_v1.1.md`; local reference implementation is `python-app/mirror_ref.py`.

## Architecture and execution boundaries

`authorised researcher -> typed immutable study -> freeze SHA-256 -> bounded persistent SQLite queue -> separately supervised worker -> allow-listed numerical reference adapter -> append-only result + reproducible unsigned receipt -> project-scoped read API`. The REST app does **not** start workers, run user-submitted Python, read arbitrary filesystem paths, execute arbitrary shell commands, or promote numerical computation to scientific verification. It does not accept public requests without a configured credential registry. The `/mirror` Next.js page is not wired to this API in Phase C; a server-side scoped session proxy is required before a production dashboard can consume it.

The service uses SQLite WAL and database triggers that prohibit updates/deletes to frozen studies and results. Each request transaction locks the database before assessing the queue limit. At most **32** queued+running global jobs, **8** per project, and **2** RUNNING jobs are permitted. Each job uses a dedicated child Python process with a **30-second timeout** and an allow-listed diagnostic model, bounded dimension/steps and a 32 KiB manifest. The child is not an OS security sandbox: deploy under a dedicated unprivileged account, enforce CPU/memory quotas and network isolation at the OS/container layer; use a reverse proxy with TLS, request-body size cap and rate limiting. Only trusted operators run worker commands. A crash leaves RUNNING jobs for manual inspection (no automatic re-execution or silent retry).

## Installation and configuration

```bash
cd python-app
python -m pip install -r requirements-dev.txt
python -m pytest -q test_mirror_service.py test_mirror_ref.py
```

Generate a long random token **outside source control** and calculate its hash, for example:

```bash
python -c 'import secrets,hashlib; t=secrets.token_urlsafe(48); print("TOKEN="+t); print("SHA256="+hashlib.sha256(t.encode()).hexdigest())'
```

Set these process environment variables using your secret manager; **never commit real values**:

```text
MIRROR_DB_PATH=/var/lib/civilisation-one/mirror/research.db
MIRROR_SOURCE_REVISION=<deployed-immutable-git-commit>
MIRROR_TOKEN_HASHES_JSON=[{"sha256":"<64-lowercase-hex>","principal":"researcher1","project":"lab1","role":"researcher"}]
```

`MIRROR_TOKEN_HASHES_JSON` accepts an array of token-hash records with `reader`, `researcher`, `reviewer`, or `operator` role, project and principal. Only salted TLS transport and carefully controlled hashes protect credentials in flight and at rest; SHA-256 of a sufficiently high-entropy random bearer secret is used for constant-time token comparison. Rotate credentials in the environment and restart. Missing/invalid token configuration causes 503; unknown/absent tokens receive 401. Hashes are not returned by the API. Scope is **project-based**; project readers can see the same project's studies/results, so do not place mutually untrusted participants in the same project. This is transitional service authentication, **not QID federation or SSO**.

Start the API bound to loopback behind an authenticated TLS reverse proxy:

```bash
uvicorn mirror_service:app --host 127.0.0.1 --port 8101 --workers 1
```

Under a *separate* supervised process, execute one durable queued job per invocation:

```bash
python -m mirror_service worker-once
```

Schedule/repeat the command using systemd or a managed scheduler; the web process never starts it. Do not deploy until runtime process limits, TLS, database backups/access controls, OS sandboxing, reverse-proxy body/rate limits, and repository dependency security audit pass. The service is independent of the Next.js dependency-audit blocker, but the website must not be declared ready while that blocker remains open.

## REST contract

All `/v1/**` endpoints require `Authorization: Bearer <token>`. Only researchers/operators create, freeze and queue studies; same-project readers and reviewers can inspect. Only the creator or an operator may freeze an individual draft.

| Method | Path | Contract |
|---|---|---|
| GET | `/health/live` | Process liveness only; no authorization or scientific claim. |
| GET | `/health/ready` | Returns 503 unless token configuration and DB schema available. |
| POST | `/v1/studies` | Typed manifest; returns `DRAFT`, not a claim of registration. |
| GET | `/v1/studies/{id}` | Project-scoped state, source manifest and hash. |
| POST | `/v1/studies/{id}/freeze` | Atomic immutable `FROZEN` registration and SHA-256; repeat is idempotent. |
| POST | `/v1/jobs?study_id={id}` | Requires 8–128-character `Idempotency-Key`; frozen study only, bounded queue. |
| GET | `/v1/jobs/{id}` | Project-scoped state `QUEUED`, `RUNNING`, `COMPUTED` or `FAILED`. |
| GET | `/v1/results/{id}` | Available only after result insertion; verifies result and receipt hashes before returning. |

Minimal exploratory study request:

```json
{
  "schema_version": "mirror.study/1.1",
  "mode": "exploratory",
  "domain": "graph",
  "model_id": "three-site-path",
  "hypothesis": "Graph-native finite-Laplacian diagnostic, no geometry claim",
  "payload": {
    "adjacency": [[0,1,0],[1,0,1],[0,1,0]],
    "times": [0.2,1.0]
  }
}
```

A confirmatory manifest additionally requires declared `reference_id`, `control_ids`, and `observable_ids`; these metadata fields are **not proof that appropriate references/controls exist**. Neither the preliminary reference adapter nor this API runs the full confirmatory statistics/evidence protocol. Regardless of study mode, no scientific validation is conferred.

## Receipt and reproducibility

The server freezes a canonically serialized manifest. It hashes the canonical JSON numerical result and stores an immutable receipt payload with `manifest_sha256`, `result_sha256`, `engine_version`, `source_revision`, `signature_status=unsigned` and `scientific_status=computed_not_validated`. The SHA-256 of this canonical receipt payload is `receipt_sha256`. Excluding job UUIDs and wall-clock timestamps from the receipt digest allows repeat execution of identical inputs to produce matching hashes **only when environment, solver and code also behave deterministically**. The source revision must be supplied by deployment; `unrecorded` is explicitly labelled and is not a sufficient provenance chain for scientific confirmation. Signed attestations, environment lock digests and full deterministic replay checks are future milestones. Hashes prove integrity relative to stored data, not scientific truth; a privileged DB administrator can rewrite data and hashes, so use externally anchored, append-only storage for independent audit.

## Scientific limitations and next gates

The input transport currently accepts JSON real matrices, not an arbitrary complex-number serialization. Quantum exact-diagonalisation is capped at dimension 16 in API manifests. Graphs are capped at 32 nodes, lattice 256 sites and 2,000 steps; deeper analyses belong in a separate resource-managed service. Quantum reference scales must come from independent controls; this API records metadata but does not prove they were independently generated. Numerical near-degeneracy tolerance is not exact degeneracy; no `d=3` graph metric inference, no sharpening critical curve, no diagnosis of conventional scar physics from a positive memory score, no TL validation. The next gates are reference/controls provenance validation; full MAT/NUM/IDX suite; solver convergence; independent uncertainty/replication; reproducible environment lock; signed receipts if configured; QID/role federation; and a session-bound dashboard proxy.

**Rule:** model output ≠ computed diagnostic ≠ validated scientific claim ≠ authorised external action.
