# P0 Repository Audit — Civilisation.One

**Audit date:** 2026-10-10  
**Audit type:** Read-only source/configuration review through the GitHub connector  
**Scope:** WEBSITE, MirrorME/API boundary, Python application security, CI, canonical register, DePIN–Tessarq compatibility, Lean 4 evidence boundary  
**Status:** Initial static audit; not a full code execution, penetration test, dependency audit, or release approval.

## Executive summary

The repositories contain meaningful working foundations, tests and explicit architecture boundaries. They do **not** establish that the entire Civilisation.One network is implemented or production-ready. The canonical component register says the complete network is not deployed and identifies some dashboard/protocol links as placeholders.

Highest-priority blockers:

1. **MirrorME API identity and abuse controls:** the Next.js POST handler validates a client-supplied session ID and memory object but does not resolve the session against a trusted server-side identity. No rate limiting is visible in the inspected handler.
2. **Browser provider-key handling:** the API-keys UI says keys are stored in tab session storage, readable by same-origin scripts, and sent to the site API. This is prototype-level, not a secure production secret vault.
3. **Python session cookie default:** C1_COOKIE_SECURE defaults to false; production must set it to true behind HTTPS and verify all cookie/CSRF controls.
4. **CI evidence:** workflow definitions exist, but no successful CI run was verified in this audit.
5. **Cross-repository compatibility:** DePIN explicitly distinguishes MVP Ed25519/SHA-256 from Tessarq ML-DSA-65/SHA3-256. Preserve the versioned adapter and conformance-test boundary.

## Findings

### P0-1 — MirrorMe API identity and abuse controls

**Evidence:** app/api/mirrorme/route.ts validates session.sessionId as a string and accepts memory from the request body. The inspected POST handler validates schema/provider choice and routes the request, but does not validate the session against a server-side session store or signed identity. No rate limiter or per-account quota is visible in this handler.

**Risk:** Unauthenticated callers may consume server-configured provider quota and submit arbitrary profile context. Origin checking is applied only when a browser-supplied provider key is present; Origin is not authentication.

**Required action:**
- Require a server-validated session or bearer credential for production routes.
- Resolve session to account/profile server-side; do not trust profileId, consent timestamps or session identity supplied in the body.
- Add distributed rate limits, request-body limits, provider quotas, timeout/cancellation and abuse telemetry.
- Add tests for unauthenticated requests, forged session IDs, profile/session mismatch, excessive requests and oversized bodies.
- Keep local/demo mode explicitly separate; it must not silently be enabled in production.

**Release gate:** Must pass before public production exposure of provider-backed MirrorMe.

### P0-2 — Browser API-key storage and provider routing

**Evidence:** components/ApiKeysRouter.tsx states keys are saved in browser tab session storage, readable by scripts on the same origin, and sent to the site API. The server accepts x-mirrorme-provider-key for a same-origin request.

**Risk:** XSS or compromised same-origin script can steal user keys; provider costs and data handling are not governed by server-side user-level controls.

**Required action:**
- For production, prefer server-side provider credentials or an encrypted, user-scoped secret vault with strict access controls.
- If browser-supplied keys remain optional, label the risk clearly, avoid persistence by default, redact logs, enforce quotas and add security tests.
- Document exactly which prompt, memory and chat fields are transmitted to each provider.

### P0-3 — Python cookie transport default

**Evidence:** python-app/app.py sets COOKIE_SECURE from C1_COOKIE_SECURE, defaulting to false; cookie creation uses that setting.

**Risk:** If deployed without the environment variable set to true, session cookies may be sent over non-HTTPS connections.

**Required action:** Production must use HTTPS and set C1_COOKIE_SECURE=true; verify HttpOnly, SameSite, path/domain scope, CSRF enforcement on all state-changing routes, proxy HTTPS detection and logout/session rotation. Add a production-configuration check that fails closed when secure cookies are disabled.

### P1-1 — CI coverage and status evidence

**Evidence:** web-platform-ci.yml defines lint, typecheck, Node tests, production build and production dependency audit. python-app-ci.yml defines pytest and compileall. These are useful gates, but workflow files alone do not prove current green runs. Review path filters so all relevant config and security-sensitive files trigger CI.

**Required action:** Capture actual run IDs/status for the target commit; run all relevant checks; add CI for cross-repository protocol conformance and Lean 4 compilation; ensure lockfiles and test paths are covered.

### P1-2 — Canonical controlled-document release set

**Evidence:** the canonical component register declares 284 named components in 23 domains and requires itself and Civilisation_One_PLATFORM_Documentation_v2.0.md to ship with matching versions, dates and release-set ID. It also says the full network is not deployed and Thin Line Theory is speculative research.

**Required action:** Keep the register authoritative. Reconcile new scope/backlog documents with the paired controlled documents before declaring them normative. Add a release gate for version/date/release-set consistency.

### P1-3 — DePIN ↔ Tessarq cryptographic compatibility

**Evidence:** DePIN docs/TESSARQ_INTEGRATION.md and docs/TESSARQ_PROTOCOL_PROFILE.md distinguish MVP Ed25519/SHA-256 from native Tessarq ML-DSA-65/SHA3-256. They correctly state that consensus finality does not prove a physical-world claim true.

**Required action:** Preserve the incompatibility boundary; run conformance vectors against the pinned Quantum-Chain revision; preserve original evidence/signatures across any adapter; do not claim production-grade physical verification without independent evaluators and operational evidence.

### P1-4 — Lean 4 proof status must be compiled and classified

**Evidence:** Lean4 README pins Lean/Mathlib v4.28.0 and instructs lake exe cache get and lake build. This static audit did not establish a successful current build or inspect every theorem.

**Required action:** Run the pinned build; inspect sorry, custom axioms, admit and placeholder propositions; publish theorem-by-theorem status. Distinguish machine-checked results from scaffolding and empirical claims. A successful Lean build proves only the encoded propositions under formal assumptions.

## Evidence collected

- WEBSITE README.md, package.json and CI workflow.
- Python CI workflow.
- app/api/mirrorme/route.ts, ApiKeysRouter search excerpt and python-app/app.py.
- Canonical component register and scope/backlog documents.
- DePIN Tessarq integration/protocol profile and Quantum-Chain README.
- Lean 4 README and lakefile.toml.

## Not performed / not claimed

- No local checkout/build/test was run by this connector-only review.
- No CI result was verified.
- No production endpoint, deployment environment, database policy, secret store or live validator network was inspected.
- No full penetration test, legal/privacy review or independent cryptographic audit was performed.
- No claim is made that all 284 components are implemented.

## Next P0 execution sequence

1. Fix/guard the MirrorMe production API identity boundary, request limits and rate limits; add regression tests.
2. Add fail-closed production configuration checks for secure cookies and provider-key mode.
3. Run and record WEBSITE and Python CI results on the exact commit.
4. Build Lean 4 and audit proof placeholders.
5. Run DePIN/Tessarq conformance tests against the pinned revision and retain artifacts.
6. Produce a component-by-component matrix for all 284 baseline components: implemented+tested, partial, specified, planned or blocked, each linked to code and test evidence.
