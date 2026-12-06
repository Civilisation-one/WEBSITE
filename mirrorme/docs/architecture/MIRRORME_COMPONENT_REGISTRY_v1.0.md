
# MirrorME Civ1FEED — Component Registry

**Document ID:** MM-CF-COMP-001  
**Version:** 1.0.0  
**Status:** Technical specification  
**Parent:** MM-CF-ARCH-001

---

# 1. Component Architecture

The system is divided into independently testable components.

| ID | Component | Layer | Priority |
|---|---|---|---|
| MM-001 | Personal Interface | Frontend | P0 |
| MM-002 | Identity Manager | Security | P0 |
| MM-003 | Personal Core | Core | P0 |
| MM-004 | Feed Manager | Ingestion | P0 |
| MM-005 | Source Processor | Ingestion | P0 |
| MM-006 | Knowledge Engine | Knowledge | P0 |
| MM-007 | Search Engine | Knowledge | P0 |
| MM-008 | Memory Engine | Memory | P0 |
| MM-009 | AI Gateway | Intelligence | P1 |
| MM-010 | Provider Adapters | Intelligence | P1 |
| MM-011 | Research Manager | Research | P1 |
| MM-012 | Experiment Manager | Research | P1 |
| MM-013 | VIREÁX Connector | Integration | P1 |
| MM-014 | Civilisation.One Connector | Integration | P2 |
| MM-015 | Notification Manager | Interface | P2 |
| MM-016 | Audit Manager | Security | P0 |
| MM-017 | Privacy Manager | Security | P0 |
| MM-018 | Data Manager | Infrastructure | P0 |
| MM-019 | Sync Manager | Infrastructure | P2 |
| MM-020 | Analytics Manager | Infrastructure | P2 |

Priority definitions:

- P0: required foundation.
- P1: core intelligence and research functionality.
- P2: extended platform functionality.

# 2. Component Specifications

## MM-001 — Personal Interface

Purpose:
Provide the user-facing MirrorME environment.

Inputs:
- User actions.
- Knowledge records.
- Feed records.
- Research records.
- AI responses.
- Memory proposals.

Outputs:
- User requests.
- Search queries.
- Memory approval actions.
- Research operations.
- Configuration changes.

Main modules:
- Dashboard.
- Personal AI chat.
- Civ1FEED explorer.
- Knowledge browser.
- Graph visualisation.
- Research workspace.
- Memory manager.
- Settings.

Security:
- Authenticated sessions.
- No direct database credentials in frontend.
- No client-side permission bypass.

Acceptance:
- User can navigate all enabled modules.
- Private records are not exposed to unauthorised users.
- All write operations use authenticated APIs.

## MM-002 — Identity Manager

Purpose:
Manage identity, sessions and authentication.

Responsibilities:
- User authentication.
- Session validation.
- Device sessions.
- Token validation.
- Logout.
- Revocation.
- Identity-provider integration.

Inputs:
- Authentication credentials or identity-provider tokens.

Outputs:
- Verified identity context.
- Session state.
- Authorisation context.

Security:
- No plaintext password storage.
- Secure token handling.
- Session expiry.
- Revocation support.

Important:
Authentication establishes identity. It does not automatically authorise access to every resource.

Acceptance:
- Invalid tokens are rejected.
- Expired sessions are rejected.
- Revoked sessions cannot access protected resources.

## MM-003 — Personal Core

Purpose:
Maintain the user's personal operating context.

Responsibilities:
- User preferences.
- Workspace configuration.
- Personal settings.
- Local/cloud routing policy.
- Personal AI configuration.
- Data classification preferences.

Inputs:
- Authenticated user context.
- Configuration updates.

Outputs:
- Resolved user configuration.
- Routing preferences.
- Personal workspace state.

Storage:
- Local configuration database.
- Optional synchronised configuration records.

Acceptance:
- Configuration is isolated by user.
- Changes are versioned.
- Sensitive settings are protected.

## MM-004 — Feed Manager

Purpose:
Control information feed lifecycle.

Feed sources:
- RSS.
- Websites.
- Documents.
- Uploaded files.
- Research publications.
- User-created notes.
- Approved integrations.

Processing states:

NEW
TRIAGED
PROCESSING
EXTRACTED
REVIEW_REQUIRED
VERIFIED
ARCHIVED
REJECTED
FAILED

Inputs:
- Source records.
- Feed configuration.
- User ingestion requests.

Outputs:
- Feed records.
- Processing jobs.
- Source metadata.
- Knowledge extraction requests.

Acceptance:
- Duplicate feed items can be detected.
- Failed processing is recorded.
- Original source references are preserved.
- Feed content cannot silently become approved memory.

## MM-005 — Source Processor

Purpose:
Extract structured content from incoming sources.

Supported initial inputs:
- Markdown.
- Plain text.
- PDF.
- HTML.
- JSON.
- Uploaded documents.

Processing stages:
1. File validation.
2. Content extraction.
3. Metadata extraction.
4. Text normalisation.
5. Source identification.
6. Checksum calculation.
7. Extraction quality assessment.

Outputs:
- Extracted text.
- Metadata.
- Source checksum.
- Processing warnings.
- Extraction status.

Security:
- Validate file types and sizes.
- Treat imported documents as untrusted.
- Do not execute embedded code.
- Isolate parsers and document processing.

Acceptance:
- Extraction failures are visible.
- Original files remain identifiable.
- Source checksums are reproducible.

## MM-006 — Knowledge Engine

Purpose:
Manage structured personal knowledge.

Knowledge objects:
- Concepts.
- Entities.
- Claims.
- Evidence.
- Documents.
- Relationships.
- Definitions.
- Research findings.

Relationship types:
- REFERENCES
- SUPPORTS
- CONTRADICTS
- DERIVED_FROM
- RELATED_TO
- PART_OF
- DEPENDS_ON
- SUPERSEDES

Inputs:
- Approved extracted information.
- User-created knowledge.
- Research results.

Outputs:
- Knowledge records.
- Relationships.
- Version history.
- Graph data.

Acceptance:
- Every imported claim can reference its source.
- Contradictory records can coexist.
- Updates preserve history.
- Epistemic status is explicit.

## MM-007 — Search Engine

Purpose:
Retrieve relevant information from the personal knowledge environment.

Search modes:
- Exact text search.
- Full-text search.
- Metadata search.
- Semantic search.
- Relationship-based retrieval.

Inputs:
- Search query.
- User identity.
- Access policy.
- Search filters.

Outputs:
- Ranked results.
- Source references.
- Relevance information.
- Access-filtered records.

Acceptance:
- Search respects user permissions.
- Results retain provenance.
- Semantic similarity is not treated as proof of truth.

## MM-008 — Memory Engine

Purpose:
Maintain durable, user-approved personal context.

Functions:
- Memory candidate extraction.
- Memory proposal.
- Provenance validation.
- Preview.
- Approval.
- Commit.
- Revision.
- Expiry.
- Audit.

Memory states:

PROPOSED
PREVIEWED
APPROVED
COMMITTED
AUDITED
REJECTED
DEFERRED

Critical rule:
An AI model may propose memory but cannot independently approve or commit it.

Inputs:
- Explicit user statements.
- User-approved knowledge records.
- Selected research context.

Outputs:
- Memory proposals.
- Approved memory records.
- Audit events.

Acceptance:
- Approval is explicit.
- Every memory has provenance.
- Rejected proposals are not committed.
- Changes are auditable.
- Expiry and deletion are supported.

## MM-009 — AI Gateway

Purpose:
Provide a unified interface for AI processing.

Responsibilities:
- Provider selection.
- Request validation.
- Context assembly.
- Privacy policy checks.
- Request routing.
- Response normalisation.
- Usage tracking.
- Error handling.

Input:

AIRequest {
    request_id
    user_id
    task_type
    prompt
    context_refs
    privacy_classification
    provider_policy
}

Output:

AIResponse {
    request_id
    provider_id
    model_id
    response
    provenance
    usage
    execution_status
}

Acceptance:
- Provider selection is policy-controlled.
- Failed providers do not silently produce fabricated success.
- Private context is not transmitted without authorisation.

## MM-010 — Provider Adapters

Purpose:
Connect multiple AI suppliers through a common contract.

Provider interface:

AIProvider {
    provider_id
    model_id
    capabilities
    execute(request)
    health_check()
}

Adapter responsibilities:
- Provider authentication.
- Request translation.
- Response normalisation.
- Timeout handling.
- Rate-limit handling.
- Provider-specific error handling.

Acceptance:
- One provider can be replaced without rewriting the Personal Core.
- Credentials remain outside source control.
- Provider health is observable.

## MM-011 — Research Manager

Purpose:
Organise research projects and scientific investigation.

Objects:
- Research project.
- Research question.
- Hypothesis.
- Claim.
- Literature reference.
- Dataset.
- Research report.

Inputs:
- User research requests.
- Knowledge records.
- Feed records.
- AI-assisted research proposals.

Outputs:
- Research records.
- Hypothesis records.
- Project updates.
- Research summaries.

Acceptance:
- Research claims have sources.
- Hypotheses remain distinguishable from findings.
- Research revisions are preserved.

## MM-012 — Experiment Manager

Purpose:
Manage computational experiments.

Responsibilities:
- Model registration.
- Experiment configuration.
- Parameter validation.
- Dataset references.
- Job submission.
- Execution tracking.
- Result storage.
- Reproducibility metadata.

Inputs:
- Model version.
- Validated parameters.
- Dataset references.
- Solver configuration.

Outputs:
- Experiment records.
- Execution jobs.
- Results.
- Execution receipts.

Acceptance:
- Experiments identify their model version.
- Inputs and outputs have integrity identifiers.
- Execution failures are recorded.
- Operational success is separate from scientific assessment.

Integration:
Thin Line Engine numerical services.

## MM-013 — VIREÁX Connector

Purpose:
Connect MirrorME with the Civilisation.One VIREÁX orchestration layer.

Responsibilities:
- Research task submission.
- Context exchange.
- AI task coordination.
- Evidence review.
- Critical analysis.
- Research synthesis.
- Memory proposal generation.

Restrictions:
- Cannot bypass MirrorME permissions.
- Cannot silently commit memory.
- Cannot publish personal content.
- Cannot assume access to private files.

Acceptance:
- Every request is authorised.
- Shared context is explicitly selected.
- Outputs retain provenance.
- Human approval remains the final memory gate.

## MM-014 — Civilisation.One Connector

Purpose:
Enable controlled access to shared Civilisation.One infrastructure.

Potential integrations:
- OUUM.
- Shared research projects.
- Collaboration services.
- Approved publications.
- Organisational identity.
- Shared knowledge resources.

Acceptance:
- Shared and personal data remain logically separated.
- Access is revocable.
- Publication requires authorised approval.
- Network failures do not corrupt local data.

## MM-015 — Notification Manager

Purpose:
Deliver relevant system notifications.

Events:
- Feed processing completed.
- Research job completed.
- Memory approval requested.
- Integration disconnected.
- Security event detected.
- Backup failure.

Acceptance:
- Notifications do not expose sensitive content unnecessarily.
- User controls notification preferences.
- Failed notifications are observable.

## MM-016 — Audit Manager

Purpose:
Maintain an auditable record of critical operations.

Audit events:
- Authentication events.
- Permission changes.
- Memory commits.
- Data exports.
- Deletion requests.
- AI provider requests.
- External data transfers.
- Publication actions.

Audit record:

AuditEvent {
    event_id
    actor_id
    action
    resource_type
    resource_id
    timestamp
    result
    provenance
}

Acceptance:
- Critical actions create audit records.
- Records cannot be silently rewritten through ordinary application operations.
- Sensitive content is not unnecessarily duplicated into logs.

## MM-017 — Privacy Manager

Purpose:
Enforce privacy classification and data-transfer rules.

Data classifications:

PUBLIC
PERSONAL
CONFIDENTIAL
RESTRICTED

Responsibilities:
- Data classification.
- Access policy evaluation.
- External transmission checks.
- Consent recording.
- Data export.
- Data deletion.
- Provider restrictions.

Acceptance:
- Restricted data is denied by default for external processing.
- Consent can be revoked.
- Deletion is traceable.
- Policy decisions are auditable.

## MM-018 — Data Manager

Purpose:
Manage persistent data and storage abstractions.

Storage categories:
- Local files.
- SQLite.
- PostgreSQL.
- Object storage.
- Search indexes.

Responsibilities:
- Database access.
- Transaction management.
- Schema migration.
- Backup.
- Recovery.
- Data integrity.

Acceptance:
- No service directly bypasses its data-access contract.
- Migrations are versioned.
- Backup restoration is tested.
- Data ownership is explicit.

## MM-019 — Sync Manager

Purpose:
Synchronise authorised personal data between devices.

Responsibilities:
- Change detection.
- Synchronisation queue.
- Conflict detection.
- Conflict resolution.
- Retry.
- Offline operation.

Acceptance:
- Offline changes are retained.
- Conflicts are visible.
- No silent destructive overwrite.
- User can disable synchronisation.

## MM-020 — Analytics Manager

Purpose:
Provide operational and personal workspace statistics.

Metrics:
- Feed volume.
- Source diversity.
- Knowledge growth.
- Research activity.
- Experiment execution.
- Storage usage.
- AI provider usage.

Restrictions:
- Personal activity statistics remain private by default.
- Shared analytics require appropriate authorisation.
- Estimated values must be labelled.
- Simulated metrics must never be presented as live measurements.

---

# 3. Component Dependencies

Personal Interface
    |
    +---- Identity Manager
    |
    +---- Personal Core
    |
    +---- Feed Manager
    |        |
    |        +---- Source Processor
    |        |
    |        +---- Knowledge Engine
    |
    +---- Search Engine
    |
    +---- Memory Engine
    |
    +---- Research Manager
    |        |
    |        +---- Experiment Manager
    |
    +---- AI Gateway
    |        |
    |        +---- Provider Adapters
    |        |
    |        +---- VIREÁX Connector
    |
    +---- Civilisation.One Connector
    |
    +---- Notification Manager

Cross-cutting services:
- Audit Manager
- Privacy Manager
- Data Manager
- Sync Manager
- Analytics Manager

# 4. Global Engineering Requirements

All components must implement:

1. Structured logging.
2. Versioned contracts.
3. Input validation.
4. Explicit failure states.
5. Permission enforcement.
6. Testable interfaces.
7. Provenance where information is transformed.
8. Health reporting where applicable.

# 5. Component Completion States

PLANNED
SPECIFIED
IMPLEMENTED
TESTED
INTEGRATED
DEPLOYED
VERIFIED

A component must not be marked DEPLOYED without deployment evidence.

A component must not be marked VERIFIED without defined acceptance tests and recorded results.

# 6. Initial Implementation Order

1. MM-018 Data Manager.
2. MM-002 Identity Manager.
3. MM-017 Privacy Manager.
4. MM-016 Audit Manager.
5. MM-003 Personal Core.
6. MM-004 Feed Manager.
7. MM-005 Source Processor.
8. MM-006 Knowledge Engine.
9. MM-007 Search Engine.
10. MM-008 Memory Engine.
11. MM-001 Personal Interface.
12. MM-009 AI Gateway.
13. MM-010 Provider Adapters.
14. MM-011 Research Manager.
15. MM-012 Experiment Manager.
16. MM-013 VIREÁX Connector.
17. MM-014 Civilisation.One Connector.
18. MM-015 Notification Manager.
19. MM-019 Sync Manager.
20. MM-020 Analytics Manager.

Dependencies may require implementation work to overlap, but security and data foundations must be established before exposing protected services.

---

**End of document — MM-CF-COMP-001**
