# ADR: Split Civilisation.One static frontend and Worker API

- **Status:** Proposed — migration authorised, implementation not yet cut over
- **Date:** 2026-12-03
- **Decision scope:** Public website delivery and application API hosting
- **Production safety:** Keep the existing Cloudflare OpenNext Worker deployment active until the replacement passes acceptance tests.

## Context

The current `Civilisation-one/WEBSITE` repository is a Next.js 16 / React 19 application. It is not a plain static HTML site. Its `next.config.mjs` currently sets `output: "standalone"`, and `wrangler.jsonc` deploys the OpenNext Worker named `civilisation-one-website`.

The App Router contains server endpoints that cannot be executed by GitHub Pages, including:

- Authentication and session endpoints: `/api/auth/*`
- Global threat data: `/api/gtims`
- Hub data: `/api/hub/sphere`
- KKF specification: `/api/kkf`
- MirrorME orchestration: `/api/mirrorme`
- VIREÁX reasoning and persistence: `/api/vireax/*`

Some endpoints are dynamic, authenticate users with cookies, call Supabase, apply rate limits, and/or invoke model providers. They must remain server-side.

The repository is currently private. GitHub Pages availability for a private repository depends on the organisation's GitHub plan. Making this repository public is not an implicit part of this migration and must not be done without a separate explicit decision.

## Decision

Adopt a split delivery architecture:

1. **Static public frontend:** publish the browser-facing website as static assets through GitHub Pages, using a dedicated static-export build target. The public custom domain is `civilisation.one` (with `www.civilisation.one` redirected or canonicalised).
2. **API and privileged operations:** keep authentication, data access, persistence, rate limiting, VIREÁX/MirrorME orchestration, and provider credentials on Cloudflare Workers. Expose the API at `https://api.civilisation.one`.
3. **Browser-to-API contract:** frontend API calls use a single configured API base URL. Cross-origin requests use credentials only where required, exact CORS allow-lists, origin/CSRF validation, and explicit cache policy. Never place service-role keys or model-provider secrets in static assets.
4. **Data ownership:** Supabase and existing persistence contracts remain authoritative. Static hosting does not become a data store and must not weaken member/node isolation or authorization.
5. **Deployment separation:** frontend and API have independent CI/deploy jobs, health checks, rollback paths, and version identifiers.

## Migration constraints

- Do not set `output: "export"` on the existing application until all dynamic route handlers and server-only dependencies have been moved behind the API boundary and the remaining page tree has been proven statically exportable.
- Do not expose the private repository or change its visibility merely to enable Pages. First verify the organisation's GitHub Pages entitlement. If private-repository Pages is unavailable, use a separate approved public frontend repository containing only intentionally public source, or use Cloudflare Pages without changing the source repository's visibility.
- Do not switch apex DNS, custom-domain ownership, or production traffic during the build/migration phase.
- Keep the existing Worker deployment available as rollback until the split system has passed end-to-end authentication, API, security, and content checks.
- Cloudflare proxying and TLS mode must be configured against GitHub Pages' documented custom-domain requirements and verified before enforcing the final DNS/proxy configuration. Do not assume that a generic orange-cloud + Full (strict) setting is valid for every Pages origin.

## Required implementation phases

### Phase 0 — inventory and compatibility
- Inventory every frontend `fetch("/api/...")`, server component data dependency, middleware, cookie use, server action, and route handler.
- Classify each endpoint as public-read, authenticated-read, authenticated-write, orchestration, or privileged.
- Identify static-export blockers and any page that currently depends on server rendering.
- Verify GitHub Pages plan eligibility and repository visibility policy.

### Phase 1 — API boundary
- Define a versioned API contract and configure `NEXT_PUBLIC_API_BASE_URL` (or equivalent build-time public setting) for the static frontend.
- Move or adapt all required server handlers to the API Worker without changing their authorization, validation, rate-limit, audit, and persistence semantics.
- Configure API-domain CORS for the exact production frontend origin; include local development origins only in non-production configuration.
- Implement secure cookie/session handling for the API subdomain, including explicit `Secure`, `HttpOnly`, `SameSite`, domain, expiry, refresh, logout, and CSRF behavior. Validate the magic-link callback flow end to end.
- Keep all secrets in Worker secret bindings, never in GitHub Pages build output.

### Phase 2 — static frontend
- Make the frontend statically exportable only after Phase 1 removes server-only dependencies from the page build.
- Add a GitHub Actions workflow that builds and deploys only the static artifact to GitHub Pages.
- Add a CI assertion that scans the published artifact for secret-like values and verifies no API route implementation or server-only credentials are bundled.
- Verify deep-link navigation, asset paths, metadata, redirects, and not-found behavior on Pages.

### Phase 3 — validation and cutover
- Run end-to-end tests for sign-in, callback, session refresh, logout, QID resolution, Hub sphere, GTIMS, KKF, VIREÁX, and MirrorME.
- Verify CORS/CSRF rejection from unapproved origins, rate limits, tenant isolation, cache headers, and no-store behavior for private responses.
- Deploy the API Worker first, validate its health and contracts, then publish the static frontend.
- Change DNS only after both sides pass acceptance. Preserve the prior Worker hostname/deployment for rollback.
- Verify `https://civilisation.one`, `https://www.civilisation.one`, and `https://api.civilisation.one` independently.

## Acceptance criteria

- A push to the frontend's approved deployment branch publishes static assets without requiring Cloudflare API credentials.
- A separately controlled Worker deployment serves all required API routes.
- No authentication, privileged operation, database access, provider key, or private member data is implemented in or shipped to GitHub Pages.
- Sign-in and session lifecycle work across the frontend/API origins with explicit security controls.
- All existing relevant tests pass, plus API contract and browser end-to-end tests.
- DNS cutover and rollback are documented and tested.
- Production is not declared migrated until live checks confirm all three hostnames and critical user journeys.

## Consequences

This architecture separates static content delivery from privileged application execution and allows independent deployment. It also introduces cross-origin authentication, CORS/CSRF, two deployment pipelines, and a more demanding integration test surface. The migration is therefore staged; it is not a DNS-only change and cannot safely be completed by enabling GitHub Pages against the current source tree.
