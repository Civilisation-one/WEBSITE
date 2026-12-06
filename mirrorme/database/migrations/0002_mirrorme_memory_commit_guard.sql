-- ============================================================
-- MirrorME Civ1FEED v1.0
-- File: mirrorme/database/migrations/0002_mirrorme_memory_commit_guard.sql
-- Document ID: MM-CF-DB-002
-- Revision: 2 (hardened)
-- Target: PostgreSQL 15+
--
-- Requires:
--   mirrorme/database/migrations/0001_mirrorme_core_v1.sql
--
-- Security lifecycle:
--   PROPOSED -> PREVIEWED -> APPROVED -> COMMITTED -> AUDIT
--
-- Security objectives:
--   1. AI services cannot directly insert committed memories.
--   2. Approval requires a separate trusted human-approval path.
--   3. Approval is bound to the exact approved payload
--      (content + sensitivity + provenance).
--   4. Commit requires a valid, current approval.
--   5. Memory and audit creation are atomic.
--   6. Lifecycle states can only be advanced by the controlled
--      functions; they cannot be forged by INSERT or UPDATE.
--   7. Approval, memory and audit history are append-only,
--      including against TRUNCATE.
--
-- Execution requirements:
--   Run as a superuser, or as a role that has CREATEROLE, owns
--   the mm schema objects and is a member of mm_memory_committer.
--   Roles are cluster-wide: the role names below are shared by
--   every database in the cluster.
--
-- Revision 2 changes (vs. the unexecuted revision 1):
--   - Removed pgcrypto dependency; uses built-in pg_catalog.sha256().
--   - mm_memory_committer no longer has BYPASSRLS; RLS stays in force
--     inside the SECURITY DEFINER functions.
--   - Fixed commit failure: FOR SHARE on memory_approvals required an
--     UPDATE privilege the committer did not have.
--   - Approval hash now covers sensitivity and provenance, not only
--     content (both are copied into the committed memory).
--   - New proposal lifecycle guard: status cannot be forged on INSERT
--     or UPDATE; identity columns are immutable; COMMITTED is final.
--   - Expired proposals cannot be approved or committed.
--   - Approver authority is re-checked at commit time.
--   - Callers that belong to mm_ai_service are refused by both
--     functions; mm_backend cannot approve (separation of duties).
--   - Members with workspace role OWNER are treated as owners.
--   - Approval decisions are now audited.
--   - Reserved audit actions can only be written by the committer;
--     audit timestamps are assigned by the database.
--   - TRUNCATE is blocked on memories, approvals and audit events.
--   - Privilege revocation now reads the table ACLs and also removes
--     TRUNCATE.
--   - Commit is idempotent: repeating it returns the original memory.
--   - All function search_paths are pg_catalog, pg_temp with fully
--     qualified object names.
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- 0. Preconditions
-- ------------------------------------------------------------

DO $$
BEGIN
    IF pg_catalog.current_setting('server_version_num')::INT < 150000 THEN
        RAISE EXCEPTION 'MirrorME requires PostgreSQL 15 or later';
    END IF;

    IF pg_catalog.to_regclass('mm.memory_proposals') IS NULL
       OR pg_catalog.to_regclass('mm.memory_approvals') IS NULL
       OR pg_catalog.to_regclass('mm.memories') IS NULL
       OR pg_catalog.to_regclass('mm.audit_events') IS NULL THEN
        RAISE EXCEPTION
            'Migration 0001_mirrorme_core_v1.sql must be applied first';
    END IF;
END;
$$;

REVOKE CREATE ON SCHEMA mm FROM PUBLIC;

-- ------------------------------------------------------------
-- 1. Roles
-- ------------------------------------------------------------
-- All four are NOLOGIN permission groups. Service logins are
-- granted membership by the database administrator:
--
--   mm_memory_committer    owns the controlled functions only.
--                          Never grant membership to a login.
--   mm_human_approval_api  the trusted human-authentication service.
--   mm_backend             the trusted application backend.
--   mm_ai_service          AI Gateway / AI workers.
--
-- A login must never belong to mm_ai_service together with
-- mm_human_approval_api or mm_backend; the functions below refuse
-- such callers.

DO $$
DECLARE
    r TEXT;
BEGIN
    FOREACH r IN ARRAY ARRAY[
        'mm_memory_committer',
        'mm_human_approval_api',
        'mm_backend',
        'mm_ai_service'
    ]
    LOOP
        IF NOT EXISTS (
            SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = r
        ) THEN
            EXECUTE pg_catalog.format('CREATE ROLE %I NOLOGIN', r);
        END IF;
    END LOOP;

    -- The commit role must never be able to log in or bypass RLS.
    IF EXISTS (
        SELECT 1 FROM pg_catalog.pg_roles
        WHERE rolname = 'mm_memory_committer'
          AND (rolbypassrls OR rolsuper OR rolcanlogin)
    ) THEN
        ALTER ROLE mm_memory_committer
            NOLOGIN NOSUPERUSER NOBYPASSRLS;
    END IF;
END;
$$;

ALTER ROLE mm_memory_committer NOINHERIT;

GRANT USAGE ON SCHEMA mm
TO mm_memory_committer, mm_human_approval_api,
   mm_backend, mm_ai_service;

-- Temporary: required so ownership of the controlled functions can
-- be transferred to mm_memory_committer. Revoked in section 13.
GRANT CREATE ON SCHEMA mm TO mm_memory_committer;

-- ------------------------------------------------------------
-- 2. Approval payload hash
-- ------------------------------------------------------------
-- Canonical form v1: the jsonb text of
--   {"v": 1, "content": ..., "sensitivity": ..., "provenance": ...}
-- jsonb normalises key order and whitespace, so equal payloads
-- always hash identically.

CREATE OR REPLACE FUNCTION mm.memory_payload_sha256(
    p_content TEXT,
    p_sensitivity TEXT,
    p_provenance JSONB
)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
STRICT
PARALLEL SAFE
SET search_path = pg_catalog, pg_temp
AS $$
    SELECT pg_catalog.encode(
        pg_catalog.sha256(
            pg_catalog.convert_to(
                pg_catalog.jsonb_build_object(
                    'v', 1,
                    'content', p_content,
                    'sensitivity', p_sensitivity,
                    'provenance', p_provenance
                )::TEXT,
                'UTF8'
            )
        ),
        'hex'
    );
$$;

ALTER TABLE mm.memory_approvals
    ADD COLUMN IF NOT EXISTS approved_payload_sha256 TEXT;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_constraint
        WHERE conname = 'memory_approvals_payload_hash_format'
          AND conrelid = 'mm.memory_approvals'::pg_catalog.regclass
    ) THEN
        ALTER TABLE mm.memory_approvals
            ADD CONSTRAINT memory_approvals_payload_hash_format
            CHECK (
                approved_payload_sha256 IS NULL
                OR approved_payload_sha256 ~ '^[0-9a-f]{64}$'
            );
    END IF;
END;
$$;

-- Approvals that existed before this migration carry no hash and
-- can never authorise a commit. Fresh approval is required.

-- ------------------------------------------------------------
-- 3. Trusted actor context
-- ------------------------------------------------------------
-- app.user_id is an assertion made by the backend after it has
-- verified the user's signed token. It is NOT cryptographic
-- identity: any login that can run arbitrary SQL can set it.
-- Defence therefore depends on (a) database credentials never
-- reaching clients and (b) the role checks in sections 9 and 10.

CREATE OR REPLACE FUNCTION mm.trusted_actor_id()
RETURNS UUID
LANGUAGE SQL
STABLE
SET search_path = pg_catalog, pg_temp
AS $$
    SELECT NULLIF(
        pg_catalog.current_setting('app.user_id', true),
        ''
    )::UUID;
$$;

REVOKE ALL ON FUNCTION mm.trusted_actor_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mm.trusted_actor_id() TO mm_memory_committer;

-- Optional correlation identifier set by the backend per request.
CREATE OR REPLACE FUNCTION mm.request_correlation_id()
RETURNS TEXT
LANGUAGE SQL
STABLE
SET search_path = pg_catalog, pg_temp
AS $$
    SELECT pg_catalog.left(
        NULLIF(pg_catalog.current_setting('app.request_id', true), ''),
        128
    );
$$;

REVOKE ALL ON FUNCTION mm.request_correlation_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mm.request_correlation_id()
TO mm_memory_committer;

-- Approval authority: workspace owner, or an ACTIVE member whose
-- role is OWNER or ADMIN. Evaluated under the caller's RLS.
CREATE OR REPLACE FUNCTION mm.can_approve_memories(
    p_workspace_id UUID,
    p_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SET search_path = pg_catalog, pg_temp
AS $$
    SELECT EXISTS (
        SELECT 1 FROM mm.workspaces w
        WHERE w.workspace_id = p_workspace_id
          AND w.owner_user_id = p_user_id
    )
    OR EXISTS (
        SELECT 1 FROM mm.workspace_members m
        WHERE m.workspace_id = p_workspace_id
          AND m.user_id = p_user_id
          AND m.membership_status = 'ACTIVE'
          AND m.role IN ('OWNER', 'ADMIN')
    );
$$;

REVOKE ALL ON FUNCTION mm.can_approve_memories(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mm.can_approve_memories(UUID, UUID)
TO mm_memory_committer;

-- The committer is subject to RLS, so it needs the policy helpers.
GRANT EXECUTE ON FUNCTION
    mm.current_user_id(),
    mm.can_access_workspace(UUID),
    mm.can_edit_workspace(UUID)
TO mm_memory_committer;

-- ------------------------------------------------------------
-- 4. Proposal lifecycle guard
-- ------------------------------------------------------------
-- Replaces revision 1's content-only trigger.
--
-- Any role:
--   - proposal_id and workspace_id are immutable;
--   - a COMMITTED or EXPIRED proposal cannot change at all;
--   - changing content, sensitivity or provenance returns the
--     proposal to PREVIEWED (prior approvals no longer match).
-- Roles other than mm_memory_committer:
--   - may INSERT only as PROPOSED or PREVIEWED;
--   - may set status only to PROPOSED, PREVIEWED or EXPIRED.

CREATE OR REPLACE FUNCTION mm.guard_memory_proposal()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
    is_committer BOOLEAN :=
        (CURRENT_USER = 'mm_memory_committer');
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.proposal_status NOT IN ('PROPOSED', 'PREVIEWED') THEN
            RAISE EXCEPTION
                'New proposals must start as PROPOSED or PREVIEWED'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END IF;

    IF NEW.proposal_id IS DISTINCT FROM OLD.proposal_id
       OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id THEN
        RAISE EXCEPTION
            'Proposal identity columns are immutable'
            USING ERRCODE = '42501';
    END IF;

    IF OLD.proposal_status IN ('COMMITTED', 'EXPIRED') THEN
        RAISE EXCEPTION
            'Proposal in state % cannot be modified',
            OLD.proposal_status
            USING ERRCODE = '42501';
    END IF;

    IF NEW.content IS DISTINCT FROM OLD.content
       OR NEW.sensitivity IS DISTINCT FROM OLD.sensitivity
       OR NEW.provenance IS DISTINCT FROM OLD.provenance THEN

        IF is_committer THEN
            RAISE EXCEPTION
                'Controlled functions must not alter proposal payload';
        END IF;

        -- An edited proposal needs a fresh review decision.
        NEW.proposal_status := 'PREVIEWED';
        RETURN NEW;
    END IF;

    IF NEW.proposal_status IS DISTINCT FROM OLD.proposal_status
       AND NOT is_committer
       AND NEW.proposal_status NOT IN ('PROPOSED', 'PREVIEWED', 'EXPIRED')
    THEN
        RAISE EXCEPTION
            'Proposal status % can only be set by the controlled '
            'approval and commit functions',
            NEW.proposal_status
            USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS memory_proposals_invalidate_approval
ON mm.memory_proposals;
DROP FUNCTION IF EXISTS mm.protect_memory_proposal_content();

DROP TRIGGER IF EXISTS memory_proposals_lifecycle_guard
ON mm.memory_proposals;

-- Named with a leading "a" so it fires before set_updated_at.
CREATE TRIGGER a_memory_proposals_lifecycle_guard
BEFORE INSERT OR UPDATE ON mm.memory_proposals
FOR EACH ROW
EXECUTE FUNCTION mm.guard_memory_proposal();

-- ------------------------------------------------------------
-- 5. Approval validation trigger
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION mm.validate_memory_approval()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
    actor_id UUID;
    p RECORD;
BEGIN
    -- Approval rows may only be created through
    -- mm.approve_memory_proposal().
    IF CURRENT_USER <> 'mm_memory_committer' THEN
        RAISE EXCEPTION
            'Direct approval insertion is prohibited'
            USING ERRCODE = '42501';
    END IF;

    actor_id := mm.trusted_actor_id();

    IF actor_id IS NULL THEN
        RAISE EXCEPTION
            'Authenticated human actor context is required'
            USING ERRCODE = '42501';
    END IF;

    IF NEW.approver_user_id IS DISTINCT FROM actor_id THEN
        RAISE EXCEPTION
            'Approval actor does not match authenticated actor'
            USING ERRCODE = '42501';
    END IF;

    IF NOT mm.can_approve_memories(NEW.workspace_id, actor_id) THEN
        RAISE EXCEPTION
            'Actor is not authorised to approve memories'
            USING ERRCODE = '42501';
    END IF;

    SELECT mp.content, mp.sensitivity, mp.provenance,
           mp.proposal_status, mp.expires_at
      INTO p
      FROM mm.memory_proposals mp
     WHERE mp.proposal_id = NEW.proposal_id
       AND mp.workspace_id = NEW.workspace_id
     FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'Proposal not found in specified workspace';
    END IF;

    IF p.proposal_status NOT IN ('PROPOSED', 'PREVIEWED') THEN
        RAISE EXCEPTION
            'Proposal cannot be approved in state %',
            p.proposal_status;
    END IF;

    IF p.expires_at IS NOT NULL
       AND p.expires_at <= pg_catalog.clock_timestamp() THEN
        RAISE EXCEPTION 'Proposal has expired';
    END IF;

    -- The database, not the caller, records what was approved
    -- and when.
    NEW.approved_payload_sha256 :=
        mm.memory_payload_sha256(p.content, p.sensitivity, p.provenance);
    NEW.decided_at := pg_catalog.clock_timestamp();

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS memory_approvals_capture_content_hash
ON mm.memory_approvals;

CREATE TRIGGER memory_approvals_capture_content_hash
BEFORE INSERT ON mm.memory_approvals
FOR EACH ROW
EXECUTE FUNCTION mm.validate_memory_approval();

-- ------------------------------------------------------------
-- 6. Approval state transition
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION mm.apply_memory_approval_state()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
    UPDATE mm.memory_proposals
       SET proposal_status =
           CASE NEW.decision
               WHEN 'APPROVE' THEN 'APPROVED'
               WHEN 'REJECT'  THEN 'REJECTED'
               WHEN 'DEFER'   THEN 'DEFERRED'
           END
     WHERE proposal_id = NEW.proposal_id
       AND workspace_id = NEW.workspace_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Proposal state could not be updated';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS memory_approvals_apply_proposal_state
ON mm.memory_approvals;

CREATE TRIGGER memory_approvals_apply_proposal_state
AFTER INSERT ON mm.memory_approvals
FOR EACH ROW
EXECUTE FUNCTION mm.apply_memory_approval_state();

-- ------------------------------------------------------------
-- 7. Committed memory and history write guards
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION mm.guard_memory_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
    IF TG_OP IN ('UPDATE', 'DELETE') THEN
        RAISE EXCEPTION
            'Committed memory records cannot be modified directly'
            USING ERRCODE = '42501';
    END IF;

    IF CURRENT_USER <> 'mm_memory_committer' THEN
        RAISE EXCEPTION
            'Direct memory writes are prohibited. '
            'Use mm.commit_memory_proposal().'
            USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS memories_write_guard ON mm.memories;

CREATE TRIGGER memories_write_guard
BEFORE INSERT OR UPDATE OR DELETE ON mm.memories
FOR EACH ROW
EXECUTE FUNCTION mm.guard_memory_write();

-- Row triggers do not fire on TRUNCATE.
CREATE OR REPLACE FUNCTION mm.reject_truncate()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
    RAISE EXCEPTION
        'TRUNCATE is prohibited on append-only table mm.%',
        TG_TABLE_NAME
        USING ERRCODE = '42501';
END;
$$;

DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['memories', 'memory_approvals', 'audit_events']
    LOOP
        EXECUTE pg_catalog.format(
            'DROP TRIGGER IF EXISTS %I ON mm.%I',
            t || '_no_truncate', t
        );
        EXECUTE pg_catalog.format(
            'CREATE TRIGGER %I BEFORE TRUNCATE ON mm.%I '
            'FOR EACH STATEMENT EXECUTE FUNCTION mm.reject_truncate()',
            t || '_no_truncate', t
        );
    END LOOP;
END;
$$;

-- Audit integrity: reserved memory-lifecycle actions can only be
-- written by the controlled functions, and the database assigns
-- the timestamp for every audit event.
CREATE OR REPLACE FUNCTION mm.guard_audit_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
    IF NEW.action IN ('MEMORY_COMMIT', 'MEMORY_APPROVAL_DECISION')
       AND CURRENT_USER <> 'mm_memory_committer' THEN
        RAISE EXCEPTION
            'Audit action % is reserved for controlled functions',
            NEW.action
            USING ERRCODE = '42501';
    END IF;

    NEW.created_at := pg_catalog.clock_timestamp();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS audit_events_insert_guard ON mm.audit_events;

CREATE TRIGGER audit_events_insert_guard
BEFORE INSERT ON mm.audit_events
FOR EACH ROW
EXECUTE FUNCTION mm.guard_audit_insert();

-- ------------------------------------------------------------
-- 8. Privileges
-- ------------------------------------------------------------
-- Remove every existing write grant on memories and approvals,
-- and TRUNCATE on audit events, from every grantee other than the
-- table owner and mm_memory_committer. The triggers above remain
-- the durable control if a broader grant is added later.

REVOKE INSERT, UPDATE, DELETE, TRUNCATE
ON mm.memories, mm.memory_approvals
FROM PUBLIC;

REVOKE TRUNCATE ON mm.audit_events FROM PUBLIC;

DO $$
DECLARE
    g RECORD;
BEGIN
    FOR g IN
        SELECT DISTINCT c.relname,
               pg_catalog.pg_get_userbyid(a.grantee) AS grantee
          FROM pg_catalog.pg_class c
          JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
         CROSS JOIN LATERAL pg_catalog.aclexplode(c.relacl) a
         WHERE n.nspname = 'mm'
           AND c.relname IN ('memories', 'memory_approvals', 'audit_events')
           AND a.grantee <> 0                 -- PUBLIC handled above
           AND a.grantee <> c.relowner
           AND pg_catalog.pg_get_userbyid(a.grantee) <> 'mm_memory_committer'
           AND (
                (c.relname IN ('memories', 'memory_approvals')
                 AND a.privilege_type IN
                     ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE'))
             OR (c.relname = 'audit_events'
                 AND a.privilege_type = 'TRUNCATE')
           )
    LOOP
        IF g.relname = 'audit_events' THEN
            EXECUTE pg_catalog.format(
                'REVOKE TRUNCATE ON mm.audit_events FROM %I', g.grantee);
        ELSE
            EXECUTE pg_catalog.format(
                'REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON mm.%I FROM %I',
                g.relname, g.grantee);
        END IF;
    END LOOP;
END;
$$;

-- The commit role: exactly what the two functions need.
-- (UPDATE on memory_proposals is also what SELECT ... FOR UPDATE
-- requires.)
GRANT SELECT ON
    mm.memory_proposals,
    mm.memory_approvals,
    mm.memories,
    mm.workspaces,
    mm.workspace_members
TO mm_memory_committer;

GRANT INSERT ON
    mm.memories,
    mm.memory_approvals,
    mm.audit_events
TO mm_memory_committer;

GRANT UPDATE (proposal_status, updated_at)
ON mm.memory_proposals
TO mm_memory_committer;

-- ------------------------------------------------------------
-- 9. Human approval function
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION mm.approve_memory_proposal(
    p_proposal_id UUID,
    p_decision TEXT,
    p_decision_note TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
    actor_id UUID;
    proposal_workspace UUID;
    new_approval_id UUID;
    approved_hash TEXT;
BEGIN
    -- SESSION_USER is the original login even inside SECURITY
    -- DEFINER. It must belong to the human approval group and must
    -- not belong to the AI or backend groups (separation of duties).
    -- Superusers are members of every role and are therefore refused.
    IF NOT pg_catalog.pg_has_role(
               SESSION_USER, 'mm_human_approval_api', 'MEMBER')
       OR pg_catalog.pg_has_role(
               SESSION_USER, 'mm_ai_service', 'MEMBER')
       OR pg_catalog.pg_has_role(
               SESSION_USER, 'mm_backend', 'MEMBER')
    THEN
        RAISE EXCEPTION
            'Database login is not authorised for human approvals'
            USING ERRCODE = '42501';
    END IF;

    actor_id := mm.trusted_actor_id();

    IF actor_id IS NULL THEN
        RAISE EXCEPTION
            'Authenticated human identity is required'
            USING ERRCODE = '42501';
    END IF;

    IF p_decision IS NULL
       OR p_decision NOT IN ('APPROVE', 'REJECT', 'DEFER') THEN
        RAISE EXCEPTION 'Invalid approval decision'
            USING ERRCODE = '22023';
    END IF;

    -- RLS applies: proposals outside the actor's workspaces are
    -- indistinguishable from missing ones.
    SELECT mp.workspace_id
      INTO proposal_workspace
      FROM mm.memory_proposals mp
     WHERE mp.proposal_id = p_proposal_id
     FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Proposal not found'
            USING ERRCODE = 'P0002';
    END IF;

    INSERT INTO mm.memory_approvals (
        workspace_id,
        proposal_id,
        approver_user_id,
        decision,
        decision_note,
        approval_method
    )
    VALUES (
        proposal_workspace,
        p_proposal_id,
        actor_id,
        p_decision,
        p_decision_note,
        'USER_ACTION'
    )
    RETURNING approval_id, approved_payload_sha256
         INTO new_approval_id, approved_hash;

    INSERT INTO mm.audit_events (
        workspace_id,
        actor_user_id,
        action,
        resource_type,
        resource_id,
        result,
        event_metadata
    )
    VALUES (
        proposal_workspace,
        actor_id,
        'MEMORY_APPROVAL_DECISION',
        'MEMORY_PROPOSAL',
        p_proposal_id,
        'SUCCESS',
        pg_catalog.jsonb_build_object(
            'approval_id', new_approval_id,
            'decision', p_decision,
            'payload_sha256', approved_hash,
            'request_id', mm.request_correlation_id(),
            'db_login', SESSION_USER
        )
    );

    RETURN new_approval_id;
END;
$$;

-- ------------------------------------------------------------
-- 10. Controlled memory commit function
-- ------------------------------------------------------------
-- Idempotency contract: calling this for a proposal that is
-- already COMMITTED returns the existing memory_id and writes
-- nothing. Concurrent calls serialise on the proposal row lock;
-- the UNIQUE constraints on mm.memories are the final backstop.

CREATE OR REPLACE FUNCTION mm.commit_memory_proposal(
    p_proposal_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
    actor_id UUID;
    proposal_row RECORD;
    approval_row RECORD;
    existing_memory_id UUID;
    new_memory_id UUID;
    payload_hash TEXT;
BEGIN
    IF NOT pg_catalog.pg_has_role(SESSION_USER, 'mm_backend', 'MEMBER')
       OR pg_catalog.pg_has_role(SESSION_USER, 'mm_ai_service', 'MEMBER')
    THEN
        RAISE EXCEPTION
            'Database login is not authorised to commit memories'
            USING ERRCODE = '42501';
    END IF;

    actor_id := mm.trusted_actor_id();

    IF actor_id IS NULL THEN
        RAISE EXCEPTION
            'Authenticated actor context is required'
            USING ERRCODE = '42501';
    END IF;

    SELECT mp.proposal_id, mp.workspace_id, mp.content,
           mp.provenance, mp.sensitivity, mp.proposal_status,
           mp.expires_at
      INTO proposal_row
      FROM mm.memory_proposals mp
     WHERE mp.proposal_id = p_proposal_id
     FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Memory proposal not found'
            USING ERRCODE = 'P0002';
    END IF;

    IF NOT mm.can_edit_workspace(proposal_row.workspace_id) THEN
        RAISE EXCEPTION
            'Actor cannot commit memories in this workspace'
            USING ERRCODE = '42501';
    END IF;

    -- Idempotent repeat.
    IF proposal_row.proposal_status = 'COMMITTED' THEN
        SELECT m.memory_id
          INTO existing_memory_id
          FROM mm.memories m
         WHERE m.proposal_id = proposal_row.proposal_id
           AND m.workspace_id = proposal_row.workspace_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION
                'Proposal is COMMITTED but has no memory record';
        END IF;

        RETURN existing_memory_id;
    END IF;

    IF proposal_row.proposal_status <> 'APPROVED' THEN
        RAISE EXCEPTION
            'Proposal must be APPROVED. Current state: %',
            proposal_row.proposal_status;
    END IF;

    IF proposal_row.expires_at IS NOT NULL
       AND proposal_row.expires_at <= pg_catalog.clock_timestamp() THEN
        RAISE EXCEPTION 'Proposal has expired';
    END IF;

    -- Latest decision wins. Approvals are append-only and are
    -- serialised by the proposal row lock, so no row lock is
    -- needed here.
    SELECT a.approval_id, a.decision, a.approver_user_id,
           a.approved_payload_sha256
      INTO approval_row
      FROM mm.memory_approvals a
     WHERE a.proposal_id = proposal_row.proposal_id
       AND a.workspace_id = proposal_row.workspace_id
     ORDER BY a.decided_at DESC, a.approval_id DESC
     LIMIT 1;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'No approval record exists';
    END IF;

    IF approval_row.decision <> 'APPROVE' THEN
        RAISE EXCEPTION 'Latest approval decision is not APPROVE';
    END IF;

    IF approval_row.approved_payload_sha256 IS NULL THEN
        RAISE EXCEPTION 'Approval has no verified payload hash';
    END IF;

    payload_hash := mm.memory_payload_sha256(
        proposal_row.content,
        proposal_row.sensitivity,
        proposal_row.provenance
    );

    IF payload_hash <> approval_row.approved_payload_sha256 THEN
        RAISE EXCEPTION
            'Proposal payload differs from approved payload';
    END IF;

    -- The approver must still hold approval authority now.
    IF NOT mm.can_approve_memories(
               proposal_row.workspace_id,
               approval_row.approver_user_id) THEN
        RAISE EXCEPTION
            'Approver no longer holds approval authority';
    END IF;

    INSERT INTO mm.memories (
        workspace_id,
        proposal_id,
        approval_id,
        content,
        provenance,
        sensitivity,
        committed_by,
        committed_at
    )
    VALUES (
        proposal_row.workspace_id,
        proposal_row.proposal_id,
        approval_row.approval_id,
        proposal_row.content,
        proposal_row.provenance,
        proposal_row.sensitivity,
        actor_id,
        pg_catalog.now()
    )
    RETURNING memory_id INTO new_memory_id;

    UPDATE mm.memory_proposals
       SET proposal_status = 'COMMITTED'
     WHERE proposal_id = proposal_row.proposal_id
       AND workspace_id = proposal_row.workspace_id;

    INSERT INTO mm.audit_events (
        workspace_id,
        actor_user_id,
        action,
        resource_type,
        resource_id,
        result,
        event_metadata
    )
    VALUES (
        proposal_row.workspace_id,
        actor_id,
        'MEMORY_COMMIT',
        'MEMORY',
        new_memory_id,
        'SUCCESS',
        pg_catalog.jsonb_build_object(
            'proposal_id', proposal_row.proposal_id,
            'approval_id', approval_row.approval_id,
            'approver_user_id', approval_row.approver_user_id,
            'payload_sha256', payload_hash,
            'request_id', mm.request_correlation_id(),
            'db_login', SESSION_USER,
            'commit_version', 2
        )
    );

    RETURN new_memory_id;
END;
$$;

-- ------------------------------------------------------------
-- 11. Function ownership and execution grants
-- ------------------------------------------------------------

ALTER FUNCTION mm.approve_memory_proposal(UUID, TEXT, TEXT)
    OWNER TO mm_memory_committer;

ALTER FUNCTION mm.commit_memory_proposal(UUID)
    OWNER TO mm_memory_committer;

REVOKE ALL ON FUNCTION mm.approve_memory_proposal(UUID, TEXT, TEXT)
FROM PUBLIC;
REVOKE ALL ON FUNCTION mm.commit_memory_proposal(UUID)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION mm.approve_memory_proposal(UUID, TEXT, TEXT)
TO mm_human_approval_api;

GRANT EXECUTE ON FUNCTION mm.commit_memory_proposal(UUID)
TO mm_backend;

-- Trigger functions and helpers are not callable by applications.
REVOKE ALL ON FUNCTION
    mm.guard_memory_proposal(),
    mm.validate_memory_approval(),
    mm.apply_memory_approval_state(),
    mm.guard_memory_write(),
    mm.reject_truncate(),
    mm.guard_audit_insert()
FROM PUBLIC;

-- Hashing is harmless and lets services show the user which
-- payload they are approving.
GRANT EXECUTE ON FUNCTION mm.memory_payload_sha256(TEXT, TEXT, JSONB)
TO mm_memory_committer, mm_human_approval_api, mm_backend, mm_ai_service;

-- ------------------------------------------------------------
-- 12. Documentation
-- ------------------------------------------------------------

COMMENT ON FUNCTION mm.approve_memory_proposal(UUID, TEXT, TEXT) IS
'Human approval entry point. Callable only by logins in '
'mm_human_approval_api that are not in mm_ai_service or mm_backend. '
'Records a decision bound to the SHA-256 of the proposal payload.';

COMMENT ON FUNCTION mm.commit_memory_proposal(UUID) IS
'Controlled, idempotent memory commit. Requires a current APPROVE '
'decision whose payload hash matches the proposal, workspace edit '
'rights for the actor and continuing authority for the approver.';

COMMENT ON FUNCTION mm.memory_payload_sha256(TEXT, TEXT, JSONB) IS
'Canonical v1 payload hash: sha256 of jsonb '
'{v:1, content, sensitivity, provenance}.';

COMMENT ON TABLE mm.memories IS
'Committed memory records. Append-only; written only by '
'mm.commit_memory_proposal().';

COMMENT ON COLUMN mm.memory_approvals.approved_payload_sha256 IS
'mm.memory_payload_sha256() of the proposal at decision time.';

-- ------------------------------------------------------------
-- 13. Close temporary privileges
-- ------------------------------------------------------------

REVOKE CREATE ON SCHEMA mm FROM mm_memory_committer;

COMMIT;

-- ============================================================
-- END MIGRATION
-- ============================================================
