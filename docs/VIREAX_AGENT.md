# VIREÁX · Crystalline Collective Intelligence pilot

VIREÁX is an advisory workflow in the Civilisation.One WEBSITE. It is not a conscious entity or an automated authority. It gives authenticated members a way to contribute sector measurements, inspect shared measurements, produce a deterministic cross-sector brief, record one human decision per brief, and run an opt-in structured reasoning review. It does not control equipment or claim scientific validation.

## Setup

1. Configure the existing Supabase passwordless sign-in with `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
2. Apply `supabase/migrations/202609270001_vireax_collective_agent.sql` to the same Supabase project.
3. Run `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, and open `/vireax` after signing in.

## Workflow and boundary

- **Reasoning review:** POST `/api/vireax/reason` accepts a versioned claim and optional user-supplied evidence packet. It runs five bounded model calls: independent first-pass reasoning, evidence ledger and criticism are launched concurrently against the same frozen input, then consistency review and synthesis run over those first-pass results. All stages currently use the same server-configured provider/model; the roles are prompts, not independent agents or independent evidence.
- Every stage goes through the MKONE router (ADR-001), configured by `MKONE_ROUTER_URL` and `MKONE_ROUTER_TOKEN`. `VIREAX_REASONING_PROVIDER` (`openai`, `anthropic`, `gemini`, `xai`, `deepseek` or `ollama`) and optional `VIREAX_REASONING_MODEL` (a router registry id) only choose the router hint; the router's policy decides which model runs. Requests are sent as `internal` unless `VIREAX_DATA_CLASSIFICATION` says otherwise. No provider keys live on this site and no browser-supplied keys are accepted. Missing configuration fails with HTTP 503; it does not fall back to a pretend review.
- The reasoning endpoint requires the existing verified QID access cookie, same-origin JSON POST, a maximum 4,000-character claim and 8,000-character evidence packet. It has a 90-second workflow deadline, 25-second per-stage timeout and 12,000-character output cap per stage. It produces no partial synthesis after a required stage fails.
- The structured output is schema-validated. Malformed model output fails closed. The audit records the provider/model, stage durations and output hashes, but not the input packet or output text. The result is returned to the user's current page and is not saved by this workflow.
- Evidence is limited to material supplied in the request. No web retrieval, external source checking, executable calculations, cost estimates or independent model comparison is wired in. The verification label remains **V0 (unverified/model review only)**. Provider-side processing, retention and charges are subject to the configured provider's terms. POST requests are limited to 10 per authenticated user per 60-second window through the shared Upstash-backed distributed limiter. In production, a missing or failing limiter returns HTTP 503 before model invocation; a limit breach returns HTTP 429. This is a basic abuse control, not a complete provider quota or spend ceiling, and does not by itself establish production readiness.
- The synthesis includes an exercise, rubric and retest suggestion. These are generated suggestions, not an objective measurement of user learning or decision improvement. There is no benchmark runner or approved personal-memory workflow in this version.
- Observations contain sector, metric, numeric value, unit, timestamp, optional HTTPS evidence link and visibility. Visibility defaults to private. Collective sharing requires an explicit checkbox in the interface. Do not enter personal or precise household data.
- Row-level security gives signed-in users their own observations and collective observations. The API strips contributor IDs from responses for other people's observations. The UUID remains accessible to authenticated clients at the Supabase REST layer; treat it as pseudonymous, not anonymous.
- Members can delete their own observations, including shared ones. Already created briefs retain a snapshot summary and evidence hash, so deletion does not undo prior incorporation into other members' briefs. The interface discloses this before sharing.
- Briefs are deterministic and cite source IDs and a SHA-256 digest of the selected field values. The digest detects changes to that input snapshot; it is not an independent verification, signature or proof that the data is true.
- A decision may mark a brief approved for further **human review** or rejected. It never executes an action. The database denies update/delete permissions for briefs and decisions to authenticated users, but database administrators retain control. These are audit records, not a tamper-proof ledger.
- The observation-to-brief workflow does not call a model provider, perform scientific inference, infer wellbeing, or combine personal MirrorME records. Reasoning reviews are a separate opt-in provider workflow and do not ingest saved observations automatically.

## Data contract

GET `/api/vireax` returns observations, own briefs and own decisions. POST JSON with `action` equal to `observe`, `brief`, `decide` or `withdraw` performs the respective change. Each request uses the existing secure cookie and Supabase row-level security. POST requires a same-origin JSON request; responses are not cached. A missing session gives HTTP 401 and missing storage configuration gives HTTP 503.

## Next gate

Before a broad rollout: deploy and verify the SQL migration, exercise sign-in and storage in an isolated Supabase project, verify the distributed limiter and add provider quota/cost controls, review provider data handling and retention, implement explicit user-approved personal-memory operations, and build held-out baseline/ablation benchmarks with preregistered scoring. Test the experience with people from at least two real sectors. No operational claims follow from example data or generated reasoning reports.
