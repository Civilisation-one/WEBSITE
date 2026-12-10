# MirrorME authenticated multi-model orchestration v2

**Status:** guarded implementation for review; not production-ready.

## Request path

1. Validate same-origin browser requests when cookie authentication is used.
2. Apply a pre-authentication IP limit and an authenticated-account limit through Upstash Redis REST.
3. Validate the Supabase access-token cookie by calling Supabase Auth. In production, unauthenticated calls are rejected.
4. Validate JSON, body size, message schema and message lengths.
5. When orchestration is explicitly enabled, require a per-request user consent flag.
6. Resolve only administrator-configured provider/model routes from server environment variables.
7. Run five stages: independent first-pass reasoning and research in parallel, a critic that receives those proposals, a verification review, and synthesis.
8. Return an advisory-only response and an audit record. If a required stage fails, return an error instead of silently falling back to a partial/single-provider answer.

## Required production configuration

- `SUPABASE_URL` and `SUPABASE_ANON_KEY` for verifying the `cv1_access_token` cookie.
- `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` for distributed rate limits. Missing or failing Redis is fail-closed in production.
- `MKONE_ROUTER_URL` and `MKONE_ROUTER_TOKEN`. Under ADR-001 every model call goes through the MKONE router in civ-intelligence-layer; this site holds no provider keys and calls no provider endpoint.
- `MIRRORME_DATA_CLASSIFICATION` (default `personal`). Under the router's current registry only local models accept `personal`; allowing cloud models for MirrorME is a registry/policy decision in the router, not here.
- `MIRRORME_ORCHESTRATION_ENABLED=true` to enable the orchestration path. It is disabled by default.
- Configure `MIRRORME_REASONING_PROVIDER`, `MIRRORME_RESEARCH_PROVIDER`, `MIRRORME_CRITIC_PROVIDER`, `MIRRORME_VERIFICATION_PROVIDER`, and `MIRRORME_SYNTHESIS_PROVIDER`; alternatively set `MIRRORME_DEFAULT_PROVIDER` and override individual stages. At least two distinct provider/model routes are required. Model overrides use the corresponding `MIRRORME_<STAGE>_MODEL` variables.
- `MIRRORME_ALLOW_LOCAL_PROTOTYPE=true` is for non-production development only. It has no effect in production.

Stage provider names (OpenAI, Anthropic, Gemini, xAI, DeepSeek, Ollama) and `MIRRORME_<STAGE>_MODEL` values (router registry ids such as `anthropic/claude-sonnet-5-5`) are sent to the router as hints. The router's policy decides which model runs and records it in its receipt. Browser-supplied API keys are always rejected. Router calls disable redirects and caching.

## Data handling and consent

Before the model router receives data, the browser must send `providerProcessingConsent: true` for that request. The interface explains whether the request is sent to one provider or all configured model providers. The route omits the preferred name and broad location from the orchestration task to minimise disclosure, but user-written messages may still contain personal data. Do not enable provider-backed processing until the deployment's privacy notice, provider agreements, retention terms and user-facing consent language have been reviewed.

The user's goal memory and interaction ledger remain browser-local; this change does not create server-side persistent memory. The authenticated Supabase user ID is used for account rate limiting and is hashed for the response's memory reference. A client-provided local profile ID is not trusted for account binding.

## Evidence and independence boundary

- Reasoning and research are separate invocations; they may still use the same provider if configured that way, though the route requires at least two distinct provider/model pairs overall.
- The critic is a separate invocation and receives the first-pass outputs so it can identify concrete counterarguments rather than critique an invisible proposal.
- The verification stage is model review only. There is no external web retrieval, code execution, deterministic proof, or independent empirical verification in this route. Agreement among models is not proof.
- The local Civilisation.One source index is project material, not independent evidence.
- All outputs are advisory; no external action is executed.

## Rate limits, budgets and known limitations

- The current distributed limiter permits up to ten requests per minute per rate-limit key (IP and authenticated account). The deployment must ensure the reverse proxy supplies trustworthy client-IP headers; do not trust client-controlled forwarding headers without proxy sanitisation.
- The orchestration has a 55-second overall deadline, a 15-second per-stage timeout, body and output limits, and fails closed when a required route is missing.
- The orchestration budget field only enforces cost when an adapter returns a trustworthy cost estimate. The current HTTP adapters do not yet provide provider/model-specific cost estimates, so this is **not a hard spend cap**. Add provider usage parsing, versioned pricing data, and a hard pre-call budget check before claiming spend protection.
- Rate limiting is not a substitute for per-account billing quotas, abuse monitoring, retention controls or a security review.
- Existing legacy single-provider behaviour remains available when orchestration is disabled, but production calls require a verified Supabase session and do not accept browser-supplied provider keys.

## Verification checklist before production

- [ ] Configure and test Supabase authentication in the target deployment.
- [ ] Configure Upstash and verify atomic increment/expiry behavior under concurrent requests.
- [ ] Confirm reverse-proxy IP headers are sanitised and correct.
- [ ] Configure at least two distinct provider/model routes and server-side credentials.
- [ ] Review privacy notices, data processing agreements and user consent for every configured provider.
- [ ] Add integration tests for unauthenticated access, expired/forged cookies, origin/CSRF, missing rate-limit service, per-user rate limits, browser key rejection, provider timeouts, cancellation, provider failures and consent enforcement.
- [ ] Add provider usage/cost estimates and enforce a real spend budget.
- [ ] Run lint, typecheck, all tests, production build and production dependency audit; fix every failing gate.
- [ ] Perform deployment-specific security review and load/abuse tests.

No production-readiness claim is made by this document.
