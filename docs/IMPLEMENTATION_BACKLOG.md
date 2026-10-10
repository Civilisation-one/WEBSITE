# Civilisation.One — Implementation Backlog

**Purpose:** Turn the Full Platform Scope into small, verifiable engineering deliveries.  
**Rule:** This is a proposed backlog, not a claim that work is already complete.

## Epic 0 — Repository and runtime audit (P0)

- [ ] Inventory repositories, default branches, deployment targets and owners.
- [ ] Map web routes, API endpoints, UI modules, database tables and migrations.
- [ ] Run and record install, typecheck, lint, test and production build results.
- [ ] Inspect authentication, session expiry, account recovery and error handling.
- [ ] Identify placeholders, mock data, TODOs, dead links and disconnected integrations.
- [ ] Inventory environment variables without exposing secret values.
- [ ] Establish component IDs C1-01 through C1-23 and map files/services to them.
- [ ] Publish a dependency graph and evidence-backed status register.

**Exit gate:** every critical workflow has an owner, reproducible test and known status.

## Epic 1 — Shared platform foundation (P0/P1)

- [ ] Standardise error envelopes and request validation.
- [ ] Establish least-privilege role and resource permissions.
- [ ] Add structured logs with sensitive-field redaction.
- [ ] Verify migrations are repeatable and safe.
- [ ] Test backup and restore procedures.
- [ ] Add CI gates for typecheck, lint, unit tests and build.
- [ ] Document local setup, required environment variables and recovery.

## Epic 2 — Identity and QID (C1-08)

- [ ] Test magic-link request, callback, session refresh, logout and expiry.
- [ ] Test rate limits, generic error responses and redirect allowlists.
- [ ] Verify database row-level security and server-side token verification.
- [ ] Add account recovery and access revocation tests.
- [ ] Document Supabase migration and environment setup.

## Epic 3 — MirrorMe and AI agent safety (C1-01, C1-18)

- [ ] Verify session isolation and profile ownership.
- [ ] Make memory consent, review, correction and deletion explicit.
- [ ] Test model-provider failures, timeouts and fallback behaviour.
- [ ] Enforce tool allowlists and human approval for consequential actions.
- [ ] Add prompt-injection and untrusted-content tests.
- [ ] Store auditable provider/model/version metadata without leaking secrets.
- [ ] Ensure scores are explainable, uncertain where appropriate and appealable.

## Epic 4 — Knowledge and research provenance (C1-10, C1-19)

- [ ] Define versioned claim, source, dataset, experiment and review schemas.
- [ ] Record provenance and assumptions for every published result.
- [ ] Distinguish proposed, tested, verified-under-assumptions, rejected and unresolved claims.
- [ ] Add reproducibility manifests and export workflows.
- [ ] Separate mathematical proof, numerical evidence and empirical validation.

## Epic 5 — Simulation and formal verification (C1-03, C1-04, C1-17, C1-22)

- [ ] Create reproducible job specifications and bounded execution.
- [ ] Add deterministic fixtures and regression tests.
- [ ] Test numerical convergence and sensitivity to parameters.
- [ ] Keep physics claims separate from formal theorem statements.
- [ ] Run Lean 4 build and record actual CI results.
- [ ] Replace placeholder propositions with meaningful definitions and theorems in dependency order.
- [ ] Benchmark classical and quantum approaches fairly.

## Epic 6 — DePIN node lifecycle (C1-06)

- [ ] Specify node identity, capability schema and protocol versions.
- [ ] Implement authenticated registration and revocation.
- [ ] Define a minimal safe workload and sandbox boundary.
- [ ] Specify signed contribution event and replay protection.
- [ ] Add independent verification and failure quarantine.
- [ ] Reconcile resource measurements, validated receipts and accounting.
- [ ] Test Sybil, replay, fabricated metrics, collusion and duplicate submissions.

## Epic 7 — Tessarq / blockchain settlement (C1-07)

- [ ] Confirm the pinned upstream commit and protocol compatibility manifest.
- [ ] Test native transaction and receipt formats end-to-end.
- [ ] Do not treat the DePIN Ed25519/SHA-256 prototype as native ML-DSA-65/SHA3-256 without a versioned adapter.
- [ ] Test validator attestations, duplicate receipts and replay resistance.
- [ ] Simulate reward accounting and failed/uncertain validation paths.
- [ ] Establish key custody, upgrade controls, pause/recovery and incident procedures.
- [ ] Require independent contract and protocol review before mainnet.

## Epic 8 — Governance and CV1 scoring (C1-09, C1-14, C1-21)

- [ ] Define proposal, vote, eligibility, delegation and appeal schemas.
- [ ] Threat-model Sybil resistance and voting concentration.
- [ ] Publish scoring formulas, units, calibration and limitations.
- [ ] Keep symbolic scores distinct from objective measurements.
- [ ] Add conflict-of-interest and treasury approval records.
- [ ] Audit emergency powers and administrative overrides.

## Epic 9 — Education, collaboration and store (C1-05, C1-15, C1-16)

- [ ] Define roles for learners, educators, carers and institutions.
- [ ] Test access control for messages, documents and student records.
- [ ] Complete accessibility and age-appropriate design review.
- [ ] Add reporting, moderation and safeguarding workflows.
- [ ] Define licence, provenance, access and refund rules for distributed assets.

## Epic 10 — Production readiness (C1-12, C1-13, C1-20, C1-23)

- [ ] Run dependency and secret scanning.
- [ ] Perform independent penetration testing and privacy review.
- [ ] Run load, backup restoration and disaster-recovery exercises.
- [ ] Add SLOs, alerting, on-call ownership and incident runbooks.
- [ ] Publish impact metrics with methodology and privacy safeguards.
- [ ] Define API versioning, deprecation and migration policy.

## Release gate checklist

- [ ] Critical tests pass on the exact release commit.
- [ ] No unresolved critical/high security findings without a documented exception.
- [ ] Migrations and rollback/recovery are tested.
- [ ] Secrets are absent from source and build artefacts.
- [ ] Monitoring and incident ownership are active.
- [ ] User privacy, consent and permission checks pass.
- [ ] Integrations have end-to-end evidence.
- [ ] Release notes state known limitations and actual validation performed.
