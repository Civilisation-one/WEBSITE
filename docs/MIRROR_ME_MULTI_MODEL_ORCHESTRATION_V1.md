# MirrorME Multi-Model Orchestration Contract v1

**Status:** Engineering baseline / not production-enabled  
**Scope:** Provider-neutral orchestration contract, stage pipeline, and deterministic regression tests.

## Contract

The versioned contract is `c1.mirrorme.orchestration.v1` in `lib/mirrorme-orchestration-contract.v1.ts`.

The pipeline supports five independently invoked stages:

1. **Reasoning** — decompose the task and produce a provisional answer.
2. **Research** — identify evidence needs and uncertainty. A model without retrieval cannot claim that it independently retrieved evidence.
3. **Critic** — receives only the original task/evidence packet during its independent first pass, with a distinct instruction to challenge assumptions, unsupported claims, counterexamples, and errors.
4. **Verification** — check claims using available mechanisms and explicitly classify model-only review.
5. **Synthesis** — synthesize stage outputs and disclose unresolved uncertainty.

Adapters implement `ModelAdapter`, normalizing a provider/model pair to the same invocation/result shape. `lib/mirrorme-provider-adapters.ts` currently supplies HTTP adapters for OpenAI, Anthropic, Gemini, xAI, DeepSeek, Ollama, and administrator-configured OpenAI-compatible endpoints. Credentials are supplied to adapters by server-side configuration and are excluded from the contract and audit payload. These adapters are not yet wired to the public route.

## Execution controls

- Sequential, parallel reasoning/research, or concurrent independent reasoning/research/critic first-pass modes.
- First-pass reasoning, research and critic stages receive no peer conclusions. Verification and synthesis receive the available first-pass outputs.
- Global deadline and per-stage timeout with abort signalling.
- Output length caps and estimated-cost budget.
- Missing adapters and failed required stages fail closed; no silent single-provider fallback.
- Each stage records provider/model, status, elapsed time, output hash, error code, and optional token/cost usage.
- Raw prompts, stage output, API keys and provider response bodies are excluded from the audit record.
- Advisory-only authority; the pipeline cannot execute external actions.

## Evidence semantics

Provider/model agreement is not independent verification. The current pipeline deliberately emits `model-review-only` and an uncertainty note. The stronger statuses `deterministic-checks-passed` and `independently-verified` are reserved for a later integration that attaches reproducible test/calculation results or independently sourced evidence. Do not upgrade the status based only on a second model's agreement.

## Current integration boundary

This commit adds a testable orchestration engine and contract, but it does **not** yet route the public `POST /api/mirrorme` handler through it. That route still uses the existing single-provider path. The existing API's client-supplied session reference and browser-supplied provider-key options remain known P0 security blockers from `docs/P0_REPOSITORY_AUDIT.md`.

Do not enable this pipeline for public production traffic until all of the following are completed and verified:

- server-validated identity/session binding and profile authorization;
- distributed rate limiting, provider quota controls and request body limits;
- server-side provider secret management (or an explicit, reviewed user-key threat model);
- route integration with a provider adapter for each supported provider (OpenAI, Anthropic, Gemini, xAI, DeepSeek, Ollama and compatible custom endpoints);
- provider-specific timeout/cancellation behavior, bounded retries only where safe, and a defined fallback policy;
- test fixtures for provider request/response normalization and adversarial failures;
- production build and dependency audit passing on the same commit;
- privacy review of prompt retention, data transmission and audit fields.

## Regression tests

`tests/mirrorme-orchestrator.test.ts` covers distinct stage invocation, critic context/instructions, parallel initial stages, fail-closed behavior, missing routes, budget enforcement and invalid configuration. `tests/mirrorme-provider-adapters.test.ts` covers provider response normalization, secret-safe error handling, server-key requirements and compatible-endpoint protocol restrictions.

## Acceptance criteria

- [x] Versioned provider-neutral contract.
- [x] Executable multi-stage pipeline with independent stage calls.
- [x] Critic is explicitly tasked to challenge the claim; independent-first-pass mode withholds peer conclusions until all first-pass work completes.
- [x] Stage provenance and non-secret audit metadata.
- [x] Regression tests for core orchestration behavior.
- [x] Provider-neutral HTTP adapters for all existing providers plus compatible endpoints (unit-tested normalization).\n- [ ] Adapters wired to the public route with server-only credential resolution.
- [ ] Public route integrated behind authenticated, rate-limited server controls.
- [ ] Provider integration tests and full CI/build/security gates green.
- [ ] Independent verification mechanisms with attached artifacts.

**Release posture: HOLD.** This is a safe foundation for review, not a production-ready multi-model feature.
