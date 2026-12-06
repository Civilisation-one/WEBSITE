# MirrorME database

PostgreSQL 15+ schema for MirrorME Civ1FEED. Every object lives in schema `mm`.

## Layout

| Path | Purpose |
|---|---|
| `migrations/0001_mirrorme_core_v1.sql` | Core schema: identity, workspaces, feeds, sources, knowledge, memory tables, RLS |
| `migrations/0002_mirrorme_memory_commit_guard.sql` | Memory commit guard (rev 2, hardened): roles, payload-bound approval, controlled commit, append-only history |
| `roles/application_grants.sql` | Least-privilege grants for the `mm_backend`, `mm_ai_service` and `mm_human_approval_api` groups |
| `tests/run_memory_commit_guard_tests.sh` | Executable security suite for test plan MM-TEST-007 (66 checks) |
| `tests/MEMORY_COMMIT_GUARD_TEST_PLAN_v1.0.md` | Test plan MM-TEST-007 |
| `tests/0001_mirrorme_core_v1_test.sql` | Core-schema RLS tests. Run against 0001 **only**, before 0002 |

The ER diagram is in `mirrorme/docs/architecture/MIRRORME_DATABASE_ERD.md`.

## Apply order

```bash
psql -v ON_ERROR_STOP=1 -f mirrorme/database/migrations/0001_mirrorme_core_v1.sql
psql -v ON_ERROR_STOP=1 -f mirrorme/database/migrations/0002_mirrorme_memory_commit_guard.sql
psql -v ON_ERROR_STOP=1 -f mirrorme/database/roles/application_grants.sql
```

Run them as a superuser, or as a role with CREATEROLE that owns the `mm` objects and is a member of `mm_memory_committer`.

## Role model (created by 0002)

| Group (NOLOGIN) | Who joins it | Can |
|---|---|---|
| `mm_backend` | Application backend login | Workspace CRUD, create proposals, call `mm.commit_memory_proposal()` |
| `mm_ai_service` | AI Gateway / worker logins | Create and edit proposals. Cannot approve or commit |
| `mm_human_approval_api` | Human-authentication service login | Call `mm.approve_memory_proposal()` |
| `mm_memory_committer` | **Nobody** | Owns the two controlled functions |

A login that belongs to `mm_ai_service` is refused by both functions. A login in `mm_backend` cannot approve, which enforces separation of duties. Superusers are refused too, because they count as members of every role.

## Memory lifecycle as enforced

1. A proposal is inserted as `PROPOSED` or `PREVIEWED`. No other starting state is accepted.
2. The human approval service calls `mm.approve_memory_proposal(id, 'APPROVE'|'REJECT'|'DEFER')` with `app.user_id` set to a workspace owner or admin. The database records the SHA-256 of `{content, sensitivity, provenance}` and audits the decision.
3. If content, sensitivity or provenance changes later, the proposal drops back to `PREVIEWED`. Only the controlled functions can set `APPROVED`, `REJECTED`, `DEFERRED` or `COMMITTED`.
4. The backend calls `mm.commit_memory_proposal(id)`. It checks the state, the expiry and the hash, and that the approver still has authority. It then writes the memory, the state change and the audit event in one transaction.
5. A repeat commit returns the original `memory_id`, so the call is idempotent. Concurrent commits serialise on the proposal row lock.

Memories, approvals and audit events are append-only. `UPDATE`, `DELETE` and `TRUNCATE` are blocked by privileges, by RLS default-deny and by triggers.

## Per-request context the backend must set

```sql
BEGIN;
SELECT set_config('app.user_id',   '<verified user uuid>', true);  -- SET LOCAL semantics
SELECT set_config('app.request_id', '<correlation id>',     true);  -- optional, audited
SELECT mm.commit_memory_proposal('<proposal uuid>');
COMMIT;
```

`app.user_id` is trusted only because database credentials never reach clients. The database cannot verify it. Token validation must be tested in the backend (TC-015).

## Running the security tests

Use a **disposable** cluster with trust auth. The suite creates cluster-wide `mmt_*` login roles and drops them afterwards.

```bash
docker run --rm -d -p 5432:5432 -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16
PGHOST=localhost PGPORT=5432 mirrorme/database/tests/run_memory_commit_guard_tests.sh
```

## Known follow-ups (not changed here)

- `0001` helpers `mm.can_access_workspace` / `mm.can_edit_workspace` use `SET row_security = off` on tables with `FORCE ROW LEVEL SECURITY`. They only work when their owner is a superuser or has BYPASSRLS. Before deploying to managed Postgres, give them a dedicated NOLOGIN BYPASSRLS owner.
- `mm.can_edit_workspace` ignores members whose workspace role is `OWNER`. 0002's approval check accepts them, so the two functions disagree.
- The proposal states in `mirrorme/docs/security/MEMORY_COMMIT_SECURITY_MODEL_v1.0.md` §3 (DRAFT, PENDING_REVIEW, WITHDRAWN, SUPERSEDED) do not match the schema's states (PROPOSED, PREVIEWED, DEFERRED, EXPIRED). One of the two needs updating.
- Memory revocation and supersession (`memory_status`) need their own controlled function. Direct updates to `mm.memories` are blocked.
