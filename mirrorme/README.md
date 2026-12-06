# MirrorME — Beta (v0.2.0-beta)

**Status:** team beta. Not deployed. Work on the `mirrorme-beta` branch.

MirrorME is Civilisation.One's personal AI workspace. This folder brings together the two halves that were developed separately:

| Half | Where | State |
|---|---|---|
| **Web prototype**: goal onboarding, router, audit ledger | `app/mirrorme/`, `app/api/mirrorme/`, `components/MirrorMe*`, `lib/mirrorme-*` | Live at civilisation.one/mirrorme as a browser-local prototype |
| **Database**: workspaces, knowledge, the memory propose → approve → commit guard | `mirrorme/database/` | Tested (66/66 security checks). **Not connected to the website and not applied to Supabase** |

Product overview: [`PRODUCT_OVERVIEW.md`](PRODUCT_OVERVIEW.md). Specifications: [`docs/`](docs/).

## Map

```
app/mirrorme/page.tsx              Page shell
app/api/mirrorme/route.ts          Router API (validation, rate limit, providers, audit)
components/MirrorMeWorkspace.tsx   Onboarding, approval, chat, ledger UI
components/MirrorMeLogin.tsx       Account sign-in
lib/mirrorme-contract.ts           Request / response / audit types
lib/mirrorme-memory-hash.ts        Payload fingerprint of approved goal memory
lib/mirrorme-orchestrator.ts       Five-stage multi-model orchestration
lib/mirrorme-provider-*.ts         Provider adapters and (dev-only) browser keys
lib/mirrorme-storage.ts            Browser-local session, memory and ledger
tests/mirrorme-*.test.ts           Web and API tests (npm test)
docs/MIRROR_*.md                   Earlier web-side design notes

mirrorme/database/migrations/      0001 core schema, 0002 memory commit guard
mirrorme/database/roles/           Least-privilege application grants
mirrorme/database/tests/           Security suite + test plan MM-TEST-007
mirrorme/docs/                     Architecture, ERD, security model
```

## Running it

```bash
# Web app
npm ci
npm run dev               # http://localhost:3000/mirrorme
npm run lint && npm run typecheck && npm test

# Database security suite (needs Docker)
docker run --rm -d --name mm-pg -p 5432:5432 -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16
PGHOST=localhost PGPORT=5432 mirrorme/database/tests/run_memory_commit_guard_tests.sh
docker stop mm-pg
```

The **MirrorME database** GitHub check runs the database suite automatically on every pull request that touches `mirrorme/database/**`.

## Team workflow

1. Branch from `mirrorme-beta`: `git switch mirrorme-beta && git switch -c mm/<short-topic>`.
2. Open pull requests **into `mirrorme-beta`**, not `main`.
3. Every pull request must keep these green: web lint, types and tests, plus the database suite when the database changes.
4. `main` deploys straight to civilisation.one through Cloudflare. Merge `mirrorme-beta` into `main` only as a deliberate release.
5. Never commit secrets. Provider keys live in server environment variables (see `/api-keys`).

### Rules that must not regress

- AI output never writes, approves or commits memory. Only an authenticated human approval does, and it is bound to the exact payload hash.
- Memories, approvals and audit events are append-only.
- A login in `mm_ai_service` never also belongs to `mm_backend` or `mm_human_approval_api`.
- Model output is advisory. `executionPerformed` stays `false` unless a separate, reviewed authority path exists.

## Beta backlog: connecting the two halves

| # | Task | Notes |
|---|---|---|
| B1 | **Choose the database home** | Supabase (alongside `supabase/migrations/`) or a dedicated Postgres. The `mm` schema creates cluster-wide roles, so it must not go into `supabase/migrations/` until the 0001 fixes below are done |
| B2 | **Identity bridge** | Map Supabase `auth.users` to `mm.users.external_subject`. The backend sets `app.user_id` only after verifying the Supabase access token |
| B3 | **0001 helper ownership** | `can_access_workspace` / `can_edit_workspace` need a dedicated NOLOGIN BYPASSRLS owner on managed Postgres; treat member role `OWNER` as an editor |
| B4 | **Goal memory → proposals** | Replace `localStorage` goal memory with `mm.memory_proposals` → `mm.approve_memory_proposal` → `mm.commit_memory_proposal`. Decide how the 5 goal fields map to `content` / `provenance` |
| B5 | **One fingerprint** | Web audit uses `lib/mirrorme-memory-hash.ts` (5 goal fields). The database uses `mm.memory_payload_sha256` (content, sensitivity, provenance). Converge after B4 |
| B6 | **Human approval service** | A separate login in `mm_human_approval_api`, distinct from the router backend |
| B7 | **Spec reconciliation** | Proposal state names in `docs/security/MEMORY_COMMIT_SECURITY_MODEL_v1.0.md` §3 differ from the schema |
| B8 | **Memory revoke / supersede** | Needs its own controlled function. Direct updates are blocked |
| B9 | **TC-015 backend test** | Token validation and the `app.user_id` trust boundary, tested in the API layer |

## Versioning

- `v0.1.1`: restructured database package, hardened migration 0002 (rev 2).
- `v0.2.0-beta`: fused into the WEBSITE repository with a CI security gate (this branch).
