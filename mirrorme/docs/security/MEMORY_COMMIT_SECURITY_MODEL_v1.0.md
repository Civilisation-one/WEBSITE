
# MirrorME Civ1FEED v1.0
## Memory Commit Security Model

**Document ID:** MM-SEC-006  
**Version:** 1.0  
**Status:** Implementation specification  
**Applies to:** Memory Engine, Personal Core, AI Gateway, Audit Manager

---

## 1. Security objective

A memory must never become permanent merely because an AI model generated it.

The system must enforce this lifecycle:

PROPOSE
  |
  v
PREVIEW
  |
  v
HUMAN APPROVAL
  |
  v
COMMIT
  |
  v
AUDIT

The AI may propose, analyse, summarise and challenge a memory.
The AI must not independently approve or commit its own proposal.

## 2. Security principals

### 2.1 Human owner

The authenticated workspace owner or an explicitly authorised member.

Permissions:
- Review memory proposals.
- Approve or reject proposals.
- Request revisions.
- Revoke or supersede memories, subject to retention policy.

### 2.2 AI service

An application service operating through the AI Gateway.

Permissions:
- Create memory proposals.
- Generate previews.
- Attach evidence and provenance.
- Request human review.

Restrictions:
- Cannot approve its own proposal.
- Cannot directly insert committed memories.
- Cannot alter approval records.
- Cannot delete audit records.

### 2.3 Backend service

The trusted application boundary.

Responsibilities:
- Validate authentication tokens.
- Resolve the authenticated actor.
- Verify workspace permissions.
- Establish trusted transaction context.
- Call narrowly scoped database functions.

The backend must not treat a user ID supplied by an untrusted client as proof of identity.

### 2.4 Database

The authoritative persistence and transaction layer.

Responsibilities:
- Enforce relational constraints.
- Enforce workspace isolation.
- Reject invalid state transitions.
- Enforce commit prerequisites.
- Persist the memory and audit event atomically.

## 3. Required proposal states

| State | Meaning |
|---|---|
| DRAFT | Proposal is being created |
| PENDING_REVIEW | Preview is ready for review |
| APPROVED | Authorised human approved it |
| REJECTED | Authorised human rejected it |
| COMMITTED | Memory was successfully persisted |
| WITHDRAWN | Proposal was withdrawn |
| SUPERSEDED | Replaced by a newer proposal |

Only an APPROVED proposal may enter COMMITTED.

A proposal cannot move from REJECTED directly to COMMITTED.

A revised proposal must receive a new review decision.

## 4. Approval requirements

An approval record must contain:

- Approval identifier.
- Proposal identifier.
- Workspace identifier.
- Authenticated human actor.
- Decision.
- Decision timestamp.
- Preview version or content hash.
- Optional reviewer comment.

The approved content must be the same content that is committed.

If the proposal changes after approval, its approval becomes invalid and a new review is required.

The database must enforce that the proposal, approval and committed memory belong to the same workspace.

## 5. Commit transaction

The commit operation must execute as one database transaction.

Required sequence:

1. Resolve the authenticated actor.
2. Verify workspace membership and approval authority.
3. Lock the proposal row.
4. Confirm proposal state is APPROVED.
5. Confirm the approval is valid and belongs to the same proposal.
6. Confirm the approved content hash matches the current proposal.
7. Confirm the proposal has not already been committed.
8. Insert the memory.
9. Mark the proposal COMMITTED.
10. Insert an immutable audit event.
11. Commit the transaction.

If any step fails, the entire transaction must roll back.

## 6. Database privilege model

Ordinary application roles must not have direct INSERT, UPDATE or DELETE permissions on committed memories.

The application must use a narrowly scoped commit function.

The function must:

- Have a fixed, safe search_path.
- Use fully qualified table and function names.
- Validate actor and workspace permissions.
- Validate approval and proposal state.
- Prevent duplicate commits.
- Write the audit event in the same transaction.
- Return the committed memory identifier.

The function must not be owned by a superuser.

Its owner must have only the privileges necessary to perform the commit.

## 7. Row-level security

Row-level security (RLS) must restrict access to workspace-owned data.

Every tenant-owned table must enforce workspace isolation.

RLS is defence in depth. It does not replace backend authentication or authorisation.

A custom PostgreSQL setting such as `app.user_id` is not, by itself, a trusted identity mechanism. A database client able to execute arbitrary SQL using the application role may be able to change that setting.

Therefore:

- Database credentials must never be exposed to clients.
- The backend must validate the user's signed authentication token.
- The backend must establish transaction context only after validation.
- The application role must have no unnecessary database privileges.
- Direct database access must be restricted to trusted services.

## 8. Audit requirements

Every approval and commit must produce an audit event.

Minimum event fields:

- Event identifier.
- Workspace identifier.
- Actor identifier.
- Event type.
- Target object identifier.
- Timestamp.
- Request or correlation identifier.
- Relevant content hash.
- Outcome.

Audit records must be append-only for ordinary application roles.

A failed commit attempt should also be recorded by the trusted application security logger, even when the database transaction rolls back.

Audit events must not contain unnecessary private content.

## 9. Idempotency and concurrency

The commit operation must be idempotent.

Repeated requests for the same approved proposal must not create duplicate memories.

Concurrent commit requests must be serialised using row-level locking and database uniqueness constraints.

A successful commit must have a unique relationship to its source proposal.

## 10. Required security tests

The implementation is not accepted until tests verify:

1. An AI service cannot directly insert a memory.
2. An unapproved proposal cannot be committed.
3. A rejected proposal cannot be committed.
4. An approval from another workspace cannot be used.
5. An approval from an unauthorised actor is rejected.
6. Modified content invalidates the previous approval.
7. Repeated commit requests do not create duplicates.
8. Concurrent commit requests create at most one memory.
9. A failed commit leaves no partial memory or audit transaction.
10. Ordinary application roles cannot modify committed memories.
11. Ordinary application roles cannot modify or delete approval history.
12. Workspace isolation remains effective across all relevant tables.

Tests must run against a real PostgreSQL instance with the actual application roles and grants.

## 11. Acceptance criteria

The security model is accepted only when:

- The database schema implements the required constraints.
- The commit function enforces the approval lifecycle.
- Application privileges prevent direct memory writes.
- Backend authentication establishes trusted actor context.
- Audit events are written atomically with successful commits.
- All security tests pass.
- The tested migration is reproducible from a clean database.

## 12. Explicit limitations

This document defines the required security model. It is not evidence that the controls have already been implemented.

The existing initial SQL schema and test script require correction before the commit migration can be considered executable or secure.

No live database, authentication provider or deployment is assumed by this specification.
