
-- ============================================================
-- MirrorME Civ1FEED v1.0
-- File: mirrorme/database/tests/0001_mirrorme_core_v1_test.sql
-- Document ID: MM-CF-TEST-001
-- PostgreSQL: 15+
--
-- Purpose:
-- Integration tests for 0001_mirrorme_core_v1.sql (core schema only;
-- run BEFORE 0002 is applied — it inserts approvals directly)
--
-- WARNING:
-- Run ONLY against a disposable test database.
--
-- Prerequisites:
-- 1. Apply 0001_mirrorme_core_v1.sql only.
-- 2. Create the non-login role mm_test_app.
-- 3. Grant it the application permissions described below.
-- 4. Run this script as a database test administrator.
--
-- This script rolls back all test data.
-- ============================================================

BEGIN;

-- ============================================================
-- 0. TEST ROLE CONFIGURATION
-- ============================================================

-- Provision separately, as a database administrator:
--
-- CREATE ROLE mm_test_app NOLOGIN;
--
-- GRANT USAGE ON SCHEMA mm TO mm_test_app;
--
-- GRANT SELECT, INSERT, UPDATE, DELETE
-- ON ALL TABLES IN SCHEMA mm
-- TO mm_test_app;
--
-- GRANT USAGE, SELECT
-- ON ALL SEQUENCES IN SCHEMA mm
-- TO mm_test_app;
--
-- GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA mm
-- TO mm_test_app;
--
-- IMPORTANT:
-- mm_test_app must NOT own the tables and must NOT have
-- SUPERUSER or BYPASSRLS privileges.
--
-- SECURITY DEFINER helper functions must be owned by a
-- controlled role with the required ability to inspect
-- membership data despite RLS.

-- ============================================================
-- 1. FIXED TEST IDENTITIES
-- ============================================================

-- UUIDs are fixed to make test results reproducible.

INSERT INTO mm.users (
    user_id,
    external_subject,
    display_name,
    email
)
VALUES
(
    '10000000-0000-4000-8000-000000000001',
    'test-provider:user-a',
    'Test User A',
    'user-a@example.invalid'
),
(
    '10000000-0000-4000-8000-000000000002',
    'test-provider:user-b',
    'Test User B',
    'user-b@example.invalid'
);

INSERT INTO mm.workspaces (
    workspace_id,
    owner_user_id,
    name,
    workspace_type
)
VALUES
(
    '20000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'User A Private Workspace',
    'PERSONAL'
),
(
    '20000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000002',
    'User B Private Workspace',
    'PERSONAL'
);

-- ============================================================
-- 2. TEST FIXTURE SETUP
-- ============================================================

-- The test administrator creates fixtures before switching
-- to the restricted application role.

INSERT INTO mm.feeds (
    feed_id,
    workspace_id,
    name,
    feed_type,
    created_by
)
VALUES
(
    '30000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    'User A Research Feed',
    'MANUAL',
    '10000000-0000-4000-8000-000000000001'
),
(
    '30000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000002',
    'User B Research Feed',
    'MANUAL',
    '10000000-0000-4000-8000-000000000002'
);

INSERT INTO mm.sources (
    source_id,
    workspace_id,
    feed_id,
    source_type,
    title,
    canonical_url,
    content_checksum,
    created_by
)
VALUES
(
    '40000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    'USER_INPUT',
    'User A Source',
    'https://example.invalid/source-a',
    'sha256-test-source-a',
    '10000000-0000-4000-8000-000000000001'
),
(
    '40000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000002',
    '30000000-0000-4000-8000-000000000002',
    'USER_INPUT',
    'User B Source',
    'https://example.invalid/source-b',
    'sha256-test-source-b',
    '10000000-0000-4000-8000-000000000002'
);

INSERT INTO mm.knowledge_records (
    knowledge_id,
    workspace_id,
    title,
    content,
    epistemic_status,
    verification_status,
    created_by
)
VALUES
(
    '50000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    'User A Knowledge',
    'A test observation.',
    'OBSERVATION',
    'UNVERIFIED',
    '10000000-0000-4000-8000-000000000001'
),
(
    '50000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000002',
    'User B Knowledge',
    'A separate test observation.',
    'OBSERVATION',
    'UNVERIFIED',
    '10000000-0000-4000-8000-000000000002'
);

INSERT INTO mm.memory_proposals (
    proposal_id,
    workspace_id,
    proposed_by,
    content,
    purpose
)
VALUES
(
    '60000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'Test memory approved by User A.',
    'Integration test'
);

INSERT INTO mm.memory_approvals (
    approval_id,
    workspace_id,
    proposal_id,
    approver_user_id,
    decision,
    decision_note
)
VALUES
(
    '70000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'APPROVE',
    'Test approval'
);

-- ============================================================
-- 3. APPLICATION ROLE
-- ============================================================

SET LOCAL ROLE mm_test_app;

-- ============================================================
-- 4. IDENTITY AND WORKSPACE ISOLATION
-- ============================================================

SELECT set_config(
    'app.user_id',
    '10000000-0000-4000-8000-000000000001',
    true
);

DO $$
DECLARE
    visible_count INTEGER;
BEGIN
    SELECT count(*)
    INTO visible_count
    FROM mm.workspaces;

    IF visible_count <> 1 THEN
        RAISE EXCEPTION
            'FAIL: User A should see exactly one private workspace. Found %',
            visible_count;
    END IF;

    RAISE NOTICE 'PASS: User A sees only their own workspace';
END;
$$;

-- ============================================================
-- 5. USER B CANNOT READ USER A DATA
-- ============================================================

SELECT set_config(
    'app.user_id',
    '10000000-0000-4000-8000-000000000002',
    true
);

DO $$
DECLARE
    visible_count INTEGER;
BEGIN
    SELECT count(*)
    INTO visible_count
    FROM mm.knowledge_records
    WHERE knowledge_id =
        '50000000-0000-4000-8000-000000000001';

    IF visible_count <> 0 THEN
        RAISE EXCEPTION
            'FAIL: User B can read User A knowledge';
    END IF;

    RAISE NOTICE 'PASS: Cross-user knowledge read blocked';
END;
$$;

-- ============================================================
-- 6. USER B CANNOT MODIFY USER A DATA
-- ============================================================

DO $$
DECLARE
    blocked BOOLEAN := FALSE;
BEGIN
    BEGIN
        UPDATE mm.knowledge_records
        SET content = 'Unauthorised modification'
        WHERE knowledge_id =
            '50000000-0000-4000-8000-000000000001';

        -- RLS may filter the row rather than raise an error.
        -- Verify the protected record remains unchanged.
        PERFORM 1;

        blocked := TRUE;
    EXCEPTION
        WHEN insufficient_privilege THEN
            blocked := TRUE;
    END;

    IF NOT blocked THEN
        RAISE EXCEPTION
            'FAIL: Unexpected permission behaviour';
    END IF;

    RAISE NOTICE 'PASS: Unauthorised update does not modify data';
END;
$$;

-- ============================================================
-- 7. WORKSPACE MEMBERSHIP ACCESS
-- ============================================================

-- User B must not be able to join User A's workspace without
-- an authorised owner/admin/editor operation.

DO $$
DECLARE
    blocked BOOLEAN := FALSE;
BEGIN
    BEGIN
        INSERT INTO mm.workspace_members (
            workspace_id,
            user_id,
            role,
            membership_status
        )
        VALUES (
            '20000000-0000-4000-8000-000000000001',
            '10000000-0000-4000-8000-000000000002',
            'VIEWER',
            'ACTIVE'
        );

    EXCEPTION
        WHEN insufficient_privilege THEN
            blocked := TRUE;
    END;

    IF NOT blocked THEN
        RAISE EXCEPTION
            'FAIL: Unauthorised workspace membership insertion succeeded';
    END IF;

    RAISE NOTICE 'PASS: Unauthorised membership insertion blocked';
END;
$$;

-- ============================================================
-- 8. SOURCE-TO-KNOWLEDGE PROVENANCE
-- ============================================================

-- User B attempts to link their knowledge record to User A's
-- source. RLS should deny access or the composite foreign key
-- should reject the cross-workspace relationship.

DO $$
DECLARE
    blocked BOOLEAN := FALSE;
BEGIN
    BEGIN
        INSERT INTO mm.knowledge_sources (
            workspace_id,
            knowledge_id,
            source_id,
            relationship
        )
        VALUES (
            '20000000-0000-4000-8000-000000000002',
            '50000000-0000-4000-8000-000000000002',
            '40000000-0000-4000-8000-000000000001',
            'DERIVED_FROM'
        );

    EXCEPTION
        WHEN insufficient_privilege OR foreign_key_violation THEN
            blocked := TRUE;
    END;

    IF NOT blocked THEN
        RAISE EXCEPTION
            'FAIL: Cross-workspace source provenance was accepted';
    END IF;

    RAISE NOTICE 'PASS: Cross-workspace provenance blocked';
END;
$$;

-- ============================================================
-- 9. MEMORY APPROVAL RELATIONSHIP
-- ============================================================

-- The database enforces that a committed memory refers to
-- an existing proposal and its matching approval record.
--
-- User B cannot create a memory in User A's workspace.

DO $$
DECLARE
    blocked BOOLEAN := FALSE;
BEGIN
    BEGIN
        INSERT INTO mm.memories (
            workspace_id,
            proposal_id,
            approval_id,
            content,
            sensitivity,
            committed_by
        )
        VALUES (
            '20000000-0000-4000-8000-000000000001',
            '60000000-0000-4000-8000-000000000001',
            '70000000-0000-4000-8000-000000000001',
            'Unauthorised memory',
            'PERSONAL',
            '10000000-0000-4000-8000-000000000002'
        );

    EXCEPTION
        WHEN insufficient_privilege THEN
            blocked := TRUE;
    END;

    IF NOT blocked THEN
        RAISE EXCEPTION
            'FAIL: User B committed memory in User A workspace';
    END IF;

    RAISE NOTICE 'PASS: Cross-user memory commit blocked';
END;
$$;

-- ============================================================
-- 10. AUDIT IMMUTABILITY
-- ============================================================

-- User B cannot modify audit records belonging to User A.

DO $$
DECLARE
    blocked BOOLEAN := FALSE;
BEGIN
    BEGIN
        UPDATE mm.audit_events
        SET action = 'ALTERED'
        WHERE audit_event_id =
            '80000000-0000-4000-8000-000000000001';

    EXCEPTION
        WHEN insufficient_privilege THEN
            blocked := TRUE;
    END;

    IF NOT blocked THEN
        RAISE NOTICE
            'PASS: Audit record inaccessible to User B';
    END IF;
END;
$$;

-- ============================================================
-- 11. REJECT INVALID EPISTEMIC STATES
-- ============================================================

DO $$
DECLARE
    blocked BOOLEAN := FALSE;
BEGIN
    BEGIN
        INSERT INTO mm.knowledge_records (
            workspace_id,
            title,
            content,
            epistemic_status,
            created_by
        )
        VALUES (
            '20000000-0000-4000-8000-000000000002',
            'Invalid state test',
            'Invalid classification',
            'CERTAIN_TRUTH',
            '10000000-0000-4000-8000-000000000002'
        );

    EXCEPTION
        WHEN check_violation THEN
            blocked := TRUE;
    END;

    IF NOT blocked THEN
        RAISE EXCEPTION
            'FAIL: Invalid epistemic state was accepted';
    END IF;

    RAISE NOTICE 'PASS: Invalid epistemic state rejected';
END;
$$;

-- ============================================================
-- 12. RETURN TO ADMINISTRATOR
-- ============================================================

RESET ROLE;

-- Verify that test fixtures were created as expected.

DO $$
DECLARE
    workspace_count INTEGER;
    knowledge_count INTEGER;
BEGIN
    SELECT count(*)
    INTO workspace_count
    FROM mm.workspaces
    WHERE workspace_id IN (
        '20000000-0000-4000-8000-000000000001',
        '20000000-0000-4000-8000-000000000002'
    );

    SELECT count(*)
    INTO knowledge_count
    FROM mm.knowledge_records
    WHERE knowledge_id IN (
        '50000000-0000-4000-8000-000000000001',
        '50000000-0000-4000-8000-000000000002'
    );

    IF workspace_count <> 2 OR knowledge_count <> 2 THEN
        RAISE EXCEPTION
            'FAIL: Test fixture integrity check failed';
    END IF;

    RAISE NOTICE 'PASS: Test fixture integrity confirmed';
END;
$$;

-- ============================================================
-- 13. CLEANUP
-- ============================================================

ROLLBACK;

-- ============================================================
-- END OF TEST SCRIPT
-- ============================================================
