# Civilisation.One — Full Platform Scope

**Version:** 1.0  
**Scope baseline date:** 2026-10-10  
**Status:** Architecture baseline; implementation status must be evidenced per component.

## Purpose

Civilisation.One is intended to be a modular, evidence-driven public-benefit ecosystem connecting human development, education, scientific research, AI, computational experimentation, decentralised infrastructure and accountable governance.

**Operating principle:** Generate ideas freely. Test them rigorously. Verify claims independently. Authorise actions explicitly. Record outcomes transparently.

This document is a delivery-oriented companion to the existing canonical register `data/Civilisation_One_Canonical_Component_Register_v2.0 (1).md` and the paired platform documentation v2.0. The canonical register remains authoritative for the 284 named baseline components across 23 domains and for controlled release/version rules. This document does not replace that controlled release set; reconcile and release the documents together before treating this scope as normative. It does not claim every capability is implemented or production-ready.

## Architecture principles

1. Modular domains with versioned interfaces and independent release gates.
2. Shared identity, authorisation, provenance, audit and verification foundations.
3. Least privilege, privacy by design, data minimisation and user-controlled memory.
4. Fail closed for unauthorised or unverified consequential actions.
5. Reproducible experiments, explicit assumptions and honest uncertainty.
6. Blockchain only where shared, independently verifiable state justifies it.
7. No personal or sensitive records placed irreversibly on a public ledger.
8. AI-generated claims are proposals until checked by suitable methods.
9. Preserve a clear distinction between prototype, tested, integrated and production states.
10. Do not claim physical, scientific, security or governance guarantees without evidence.

## Domain register

| ID | Domain | Intended scope | Minimum completion evidence |
|---|---|---|---|
| C1-01 | MirrorMe | Goals, reasoning reflection, independent criticism, user-approved memory, progress and recommendations | Permission tests, memory-consent tests, end-to-end workflow |
| C1-02 | MKone / MK Core | Symbolic and numerical reasoning, structured state, reproducible runs, interruptibility | Test suite, reproducibility fixtures, cancellation and audit tests |
| C1-03 | Thin Line research | Definitions, assumptions, dynamical systems, convergence, falsification and physics recovery tests | Versioned model, independent reproduction, explicit limits |
| C1-04 | Quantum / QVIREAX | Circuit simulation, hardware adapters, resource estimates, benchmarks and network research | Provider contract tests, reproducible benchmark and error analysis |
| C1-05 | Education / Uniscience | Courses, learning paths, student/teacher/carer spaces, research collaboration | Accessibility and safeguarding review, learner workflow tests |
| C1-06 | DePIN / ObserverNodes | Node registry, capabilities, health, work allocation, evidence, accounting and disputes | End-to-end verified workload and reward reconciliation |
| C1-07 | Blockchain / digital assets | Transactions, wallet signing, contracts, upgrades, settlement and monitoring | Contract tests, security review, testnet evidence and recovery drill |
| C1-08 | Identity / QID | Authentication, recovery, credentials, roles, revocation and privacy | Auth/session tests, permission matrix and recovery tests |
| C1-09 | Governance / No Throne | Proposals, eligibility, voting, delegation, appeals, conflict disclosures and audit | Simulated election, Sybil/threat tests and traceable execution |
| C1-10 | Collective Knowledge | Searchable concepts, equations, papers, datasets, provenance and claim states | Provenance checks, source attribution and version history |
| C1-11 | Developer platform | APIs, SDKs, webhooks, sandboxed extensions, quotas and compatibility | OpenAPI/contracts, auth tests and integration fixtures |
| C1-12 | Data infrastructure | Relational/object storage, jobs, queues, search, migrations, backups and observability | Restore test, migration tests, monitoring and runbooks |
| C1-13 | Security/privacy/audit | Least privilege, secrets, encryption, threat modelling, incident response and logs | Security tests, access review, incident runbook and audit evidence |
| C1-14 | CV1 Score / Evolutionary Code Map | Explainable scores, evidence references, EXIST/PROBABILITY/NON_EXIST states and appeals | Defined scoring semantics, validation fixtures and bias/abuse review |
| C1-15 | Civilisation.Store | Research assets, education materials, software modules, licences and access | Provenance/licence checks, secure distribution and refund/access tests |
| C1-16 | Collaboration | Workspaces, projects, messaging, notifications, document permissions and moderation | Role-based access tests, reporting and safeguarding workflow |
| C1-17 | Simulation labs | Numerical models, parameter sweeps, sensitivity, convergence and measured-data comparison | Reproducible run manifest, numerical validation and resource limits |
| C1-18 | AI agents | Routing, tool permissions, memory boundaries, tracing, timeouts and cancellation | Prompt-injection tests, tool policy tests and trace completeness |
| C1-19 | Research publishing | Proposals, literature, specifications, datasets, code, review and export | Reproduction package, citations and limitation statement |
| C1-20 | Public benefit / impact | Access, outcomes, participation, costs and impact reporting | Published methodology, privacy review and traceable source data |
| C1-21 | Funding / treasury | Budgets, grants, donations, approvals, contributor payments and reporting | Reconciled ledger, approval controls and financial audit trail |
| C1-22 | Quality / reliability | Unit, integration, end-to-end, formal, security, performance and recovery tests | CI gates and release evidence |
| C1-23 | Interoperability | External integrations, portable data, standards, compatibility and migration | Contract tests, version policy and migration tests |

## Target architecture

```mermaid
flowchart TB
  U[Users and institutions] --> UI[Web and mobile applications]
  UI --> GW[API gateway and identity]
  GW --> APP[Application services]
  APP --> AI[AI and agent orchestration]
  APP --> SCI[Science and simulation]
  APP --> EDU[Education and knowledge]
  APP --> GOV[Governance and scoring]
  APP --> DEP[DePIN coordinator]
  APP --> DB[(Database, object storage and search)]
  AI --> EXT[External AI providers]
  SCI --> EXT
  AI --> EV[Evidence, provenance and audit]
  SCI --> EV
  DEP --> EV
  GOV --> EV
  EV --> BC[Optional blockchain settlement]
  DEP --> BC
```

### Proposed stack, subject to repository audit

- Web: Next.js, React, TypeScript.
- API: existing TypeScript services and/or Python FastAPI where justified.
- Structured storage: PostgreSQL/Supabase where already adopted.
- Research artefacts: access-controlled object storage.
- Scientific computing: Python, NumPy/SciPy and Qiskit only for suitable workloads.
- Formal verification: Lean 4 for propositions formalised in its logic.
- Blockchain: retain and test the existing Tessarq/Quantum-Chain direction before considering redesign.
- Deployment: containers, CI/CD, secrets management, monitoring, backups and tested recovery.

The repository's actual implementation and dependency constraints take precedence over aspirational stack choices. Existing canonical documentation states that the complete Civilisation.One network is not deployed and that some dashboard/protocol links remain placeholders; current status must be rechecked against code and CI before each release.

## Evidence and verification lifecycle

1. **Propose:** record the claim, task or action.
2. **Ground:** record assumptions, sources, input data and version identifiers.
3. **Verify:** run an appropriate test, independent calculation, formal proof or review.
4. **Authorise:** check identity, permissions, policy and required human approval.
5. **Execute:** perform only the authorised operation.
6. **Record:** preserve the outcome, failures, limitations and evidence references.

Suggested claim states: `proposed`, `under_test`, `verified_under_assumptions`, `rejected`, `unresolved`.

A simulation is not automatically a proof. A formal proof covers only the proposition and assumptions encoded. A ledger transaction proves acceptance under ledger rules, not the truth of an external claim.

## Security, privacy and safety requirements

- Deny-by-default permissions and least-privilege service identities.
- Secrets remain outside source control; rotate exposed credentials.
- Keep personal memories inspectable, consent-based, correctable and deletable where applicable.
- Separate user identity from public contribution records.
- Keep sensitive personal data off public blockchains.
- Sandbox node workloads and AI-executed code.
- Treat external documents, web content and model output as untrusted input.
- Require explicit approval for consequential actions.
- Record administrative access and security-relevant decisions.
- Provide incident response, backup restoration and service recovery procedures.
- Apply age-appropriate safeguards to services intended for children.

## DePIN acceptance path

```mermaid
flowchart TD
  A[Authenticate and register node] --> B[Measure capability and health]
  B --> C[Assign bounded workload]
  C --> D[Execute in sandbox]
  D --> E[Produce signed evidence]
  E --> F[Independent validation]
  F -->|Pass| G[Calculate contribution]
  G --> H[Authorise and settle reward]
  F -->|Fail or uncertain| I[Quarantine, dispute and audit]
```

A heartbeat is not proof of useful work. A node's own assertion is not independent validation. Cryptographic formats and protocol versions must not be mixed without an explicit, versioned adapter.

## Delivery stages

### P0 — Audit and foundation
Inventory repositories, routes, migrations, services, environments and existing tests. Establish a component register, dependency map, secrets policy, CI gates, backups and observability.

**Exit:** reproducible build and a verified baseline.

### P1 — Minimum usable platform
Stabilise authentication/recovery, profiles, permissions, workspaces, knowledge provenance, core MirrorMe flow and audit trail.

**Exit:** one reliable end-to-end user workflow.

### P2 — Education and research
Add reproducible simulation jobs, education/collaboration flows, research versioning, formal checks where appropriate and publication exports.

**Exit:** experiments can be reproduced and limitations documented.

### P3 — DePIN testnet
Implement authenticated nodes, bounded workload, independent validation, contribution accounting, adversarial tests, settlement reconciliation and recovery.

**Exit:** successful end-to-end test from workload assignment to validated receipt and settlement.

### P4 — Production hardening
Complete independent security/privacy reviews, load and disaster-recovery tests, operational ownership, monitoring, incident runbooks and controlled rollout.

**Exit:** production-critical acceptance gates pass.

## Required component status values

Use exactly one status per component, supported by evidence:

- `not_assessed`
- `planned`
- `in_progress`
- `implemented_unverified`
- `tested`
- `integrated`
- `production_verified`
- `blocked`

Do not infer status from a page, README, mock response or prototype alone.

## Definition of done

A component is complete only when it has:
- Unique ID, owner, purpose and interface.
- Documented dependencies and security boundaries.
- Implementation evidence and version information.
- Automated acceptance tests appropriate to its risk.
- Verified integration with dependencies.
- Monitoring, failure handling and rollback/recovery.
- Documentation, limitations and audit trail.
- Independent or regulatory approval where required.

**Completion rule:** implemented AND tested AND integrated AND evidence recorded.

## Immediate next action

Audit the current `Civilisation-one/WEBSITE`, `Civilisation-one/DePIN`, `Civilisation-one/Quantum-Chain` and `Civilisation-one/Lean4` repositories; map the current code to this register; then implement in dependency order. Do not claim the entire platform is complete until each component's acceptance evidence exists.
