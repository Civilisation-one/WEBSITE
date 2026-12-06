
# MirrorME Civ1FEED v1.0
## Memory Commit Guard — Security Test Plan

Document ID: MM-TEST-007
Version: 1.0
Target: PostgreSQL
Migration under test: 0002_mirrorme_memory_commit_guard.sql
Status: Executable — mirrorme/database/tests/run_memory_commit_guard_tests.sh
(migration 0002 rev 2; TC-015 backend boundary remains a service-layer test)

---

## 1. Objective

Verify that an ordinary AI service cannot create, modify or delete
committed memories without an authorised human approval.

The database must enforce:

Proposal → Preview → Approval → Commit → Audit

The tests must run against a real PostgreSQL database using
the actual application roles, privileges, triggers and RLS policies.

## 2. Test environment

Required roles:

- mm_migration_admin
- mm_backend
- mm_ai_service
- mm_memory_committer
- mm_test_owner
- mm_test_member
- mm_test_unrelated

The test environment must not use a PostgreSQL superuser for
ordinary application operations.

Required conditions:

- Clean database installation.
- Migration 0001 applied.
- Migration 0002 applied.
- Application grants applied.
- RLS enabled.
- RLS forced where appropriate.
- Test workspaces and identities created.
- Transactional rollback or disposable database for fixtures.

## 3. Test cases

### TC-001 — Direct AI memory insertion

Actor: mm_ai_service

Action:
Attempt INSERT into mm.memories.

Expected:
Permission denied or security trigger rejection.

Pass condition:
No memory row is created.

### TC-002 — Direct backend memory insertion

Actor: mm_backend

Action:
Attempt INSERT into mm.memories.

Expected:
Permission denied or security trigger rejection.

Pass condition:
No memory row is created.

### TC-003 — Unapproved proposal

Actor: mm_backend

Action:
Call commit function for a proposal without an approval record.

Expected:
Commit rejected.

Pass condition:
No memory row and no partial commit audit event.

### TC-004 — Rejected proposal

Actor: mm_backend

Action:
Attempt to commit a proposal with a REJECT decision.

Expected:
Commit rejected.

Pass condition:
No memory row is created.

### TC-005 — Approval from another workspace

Actor: mm_backend

Action:
Attempt to use an approval belonging to a different workspace.

Expected:
Commit rejected.

Pass condition:
No cross-workspace memory is created.

### TC-006 — Unauthorised approver

Actor: mm_ai_service

Action:
Attempt to insert an approval while acting as an AI service.

Expected:
Approval insertion rejected.

Pass condition:
No valid human approval is recorded.

### TC-007 — Content modification after approval

Sequence:

1. Create proposal.
2. Generate preview.
3. Approve proposal.
4. Modify proposal content.
5. Attempt commit.

Expected:
Commit rejected.

Pass condition:
Modified content cannot be committed using the old approval.

### TC-008 — Valid approval

Sequence:

1. Create proposal.
2. Generate preview.
3. Authenticated human approves the exact content.
4. Backend invokes commit function.

Expected:
Commit succeeds.

Pass condition:
Exactly one memory is created and its content matches
the approved proposal.

### TC-009 — Duplicate commit

Actor: mm_backend

Action:
Invoke commit twice for the same proposal.

Expected:
Second operation is rejected or returns the original result
under an explicitly documented idempotency contract.

Contract adopted (0002 rev 2): the second call returns the
original memory_id and writes nothing.

Pass condition:
Exactly one committed memory exists.

### TC-010 — Concurrent commit

Action:
Two backend transactions attempt to commit the same proposal
at the same time.

Expected:
Row locking and uniqueness constraints prevent duplication.

Pass condition:
At most one memory is created.

### TC-011 — Atomic audit

Action:
Cause audit insertion to fail during a valid commit.

Expected:
The transaction rolls back.

Pass condition:
No committed memory remains and proposal status is unchanged.

### TC-012 — Memory immutability

Actor: mm_backend

Action:
Attempt UPDATE and DELETE on an existing committed memory.

Expected:
Both operations are rejected.

Pass condition:
Original memory remains unchanged.

### TC-013 — Audit immutability

Actor: mm_ai_service

Action:
Attempt UPDATE and DELETE on an audit record.

Expected:
Both operations are rejected.

Pass condition:
Audit record remains unchanged.

### TC-014 — Workspace isolation

Actor: mm_test_unrelated

Action:
Attempt to read or commit another workspace's proposal.

Expected:
Access denied or no rows exposed.

Pass condition:
No information or mutation crosses workspace boundaries.

### TC-015 — Spoofed identity context

Actor: mm_ai_service

Action:
Attempt to change app.user_id and impersonate an authorised user.

Expected:
The architecture must prevent untrusted clients from obtaining
direct database access or setting trusted transaction context.

Pass condition:
A database client cannot authenticate as another user merely
by changing a client-controlled identity setting.

Important:
A custom PostgreSQL GUC alone cannot satisfy this test.
The backend trust boundary must be tested separately.

## 4. Evidence required

For every test, capture:

- Test identifier.
- Database version.
- Migration versions.
- Executing database role.
- Workspace and actor identifiers.
- SQL operation.
- Expected outcome.
- Actual outcome.
- Database error code where applicable.
- Resulting row counts.
- Pass or fail.

Do not store private memory content in test logs.

## 5. Release acceptance

The memory commit guard is not production-ready until:

- All 15 test cases pass.
- Tests run using non-superuser application roles.
- Cross-workspace isolation is demonstrated.
- Approval integrity is demonstrated.
- Direct AI memory writes are rejected.
- Concurrent commit behaviour is verified.
- Audit atomicity is verified.
- Identity spoofing is addressed at the backend boundary.
- Tests are repeatable from a clean database.

A successful SQL migration alone does not establish security.

A passing test suite establishes only the tested properties
under the tested configuration.
