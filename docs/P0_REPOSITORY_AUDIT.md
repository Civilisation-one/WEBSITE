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


## CI evidence update — 2026-10-10

This section supersedes the earlier statement that CI runs had not been verified. The evidence below comes from the recorded GitHub Actions run URLs and issue-thread run summaries; the live Actions pages were not readable through this session, so their current post-comment status is not independently refreshed here.

| Area | Run | Commit | Verified result | Remaining caveat |
|---|---|---|---|---|
| Website lint, types and unit tests | https://github.com/Civilisation-one/WEBSITE/actions/runs/38032139592 | `47418ab6771185c901c037c740725dc11ab589f1` | Passed: dependency installation, ESLint, TypeScript check, `npm test` | Production build was still in progress at last recorded inspection; workflow not fully green |
| Website production dependency audit | Reported alongside website CI | — | Failed | High-severity advisories reported for `sharp < 0.35.5` (GHSA-wq5f-xc86-pv6w) and `source-map-js 1.0.0–1.2.1` (GHSA-68fv-2mgg-jv7q); update lockfile deliberately and rerun audit/tests |
| Python app tests | https://github.com/Civilisation-one/WEBSITE/actions/runs/38032149022 | `a2c0fdc1c1ec4ebc8dbe2f96186c315f73e2ae59` | Passed: dependency installation, `python -m pytest -q`, `python -m compileall -q app.py` | This is the reported run result; not evidence of a full production deployment |

The two CI runs above used different commit SHAs. Do not combine them into a claim that one identical repository revision passed both stacks. Re-run both suites against the same intended merge commit before release.

## Acceptance-criteria tracking

| Criterion | Status | Evidence / remaining work |
|---|---|---|
| P0/P1 workflow owner, path and reproducible test | Partial | This document identifies key code paths and tests, but a complete owner-assigned P0/P1 register remains outstanding |
| Evidence-backed status per audited component | Partial | Static source findings and the canonical 284-component/23-domain baseline are available; exhaustive component-by-component mapping remains outstanding |
| Security-sensitive gaps documented safely | In progress | API identity/session binding, browser key handling and secure-cookie defaults documented; no secrets reproduced |
| No unsupported production-readiness claim | Satisfied for this audit | Audit explicitly distinguishes static inspection, test evidence and production readiness |
| Exact files, runs, commits or reproducible failures linked | Partial | CI run links and selected paths are recorded; further repository families, Lean 4, protocol and integration evidence must be attached |

## Immediate remediation queue

1. **P0 — API identity/session binding:** implement server-side authentication/session resolution and authorization in the MirrorMe API; add regression tests for anonymous calls, forged session IDs and cross-profile access.
2. **P0 — Production cookie posture:** fail closed when production is configured with insecure cookies or missing HTTPS/session security settings; add configuration tests.
3. **P1 — Dependency advisories:** update the vulnerable transitive dependency tree with a reviewed lockfile change, then run install, lint, typecheck, unit tests, production build and production audit.
4. **P1 — Evidence consistency:** obtain a fully completed website workflow and run the Python suite on the same candidate commit; record run IDs, commit SHA and each job result.
5. **P1 — Audit completeness:** map all 284 canonical IDs to repository/path, maturity state, owner, reproducible test, evidence link and blocker; mark unavailable evidence as `unknown`, never as implemented.
6. **P1 — Integration proof:** add versioned DePIN/Tessarq crypto-profile conformance vectors and record Lean 4 build/proof status with theorem-level evidence.

**Release decision:** HOLD. The available evidence does not establish a fully green website workflow, resolved dependency advisories, authenticated production MirrorMe access, or complete cross-repository coverage.
