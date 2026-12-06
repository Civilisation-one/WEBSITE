
-- ============================================================
-- MirrorME Civ1FEED v1.0
-- File: mirrorme/database/migrations/0001_mirrorme_core_v1.sql
-- Document ID: MM-CF-DB-001
-- PostgreSQL: 15+
-- Status: Initial schema / implementation draft
--
-- IMPORTANT:
-- 1. This migration has not been applied to a live database.
-- 2. Application authentication must establish app.user_id.
-- 3. Application transactions must use SET LOCAL for identity.
-- 4. Workspace access is enforced using PostgreSQL RLS.
-- 5. No AI-generated content is automatically approved as memory.
-- ============================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS mm;

-- ============================================================
-- 1. IDENTITY
-- ============================================================

CREATE TABLE IF NOT EXISTS mm.users (
    user_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Subject identifier from the external identity provider.
    external_subject TEXT NOT NULL UNIQUE,

    display_name TEXT,
    email TEXT,

    account_status TEXT NOT NULL DEFAULT 'ACTIVE'
        CHECK (account_status IN (
            'ACTIVE',
            'SUSPENDED',
            'DEACTIVATED'
        )),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    UNIQUE (user_id, external_subject)
);

CREATE INDEX IF NOT EXISTS idx_mm_users_external_subject
    ON mm.users (external_subject);

-- ============================================================
-- 2. PERSONAL WORKSPACES
-- ============================================================

CREATE TABLE IF NOT EXISTS mm.workspaces (
    workspace_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    owner_user_id UUID NOT NULL
        REFERENCES mm.users(user_id),

    name TEXT NOT NULL,
    description TEXT,

    workspace_type TEXT NOT NULL DEFAULT 'PERSONAL'
        CHECK (workspace_type IN (
            'PERSONAL',
            'RESEARCH',
            'COLLABORATIVE'
        )),

    workspace_status TEXT NOT NULL DEFAULT 'ACTIVE'
        CHECK (workspace_status IN (
            'ACTIVE',
            'ARCHIVED',
            'SUSPENDED'
        )),

    settings JSONB NOT NULL DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    UNIQUE (workspace_id, owner_user_id)
);

CREATE INDEX IF NOT EXISTS idx_mm_workspaces_owner
    ON mm.workspaces(owner_user_id);

CREATE TABLE IF NOT EXISTS mm.workspace_members (
    membership_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    workspace_id UUID NOT NULL
        REFERENCES mm.workspaces(workspace_id)
        ON DELETE CASCADE,

    user_id UUID NOT NULL
        REFERENCES mm.users(user_id),

    role TEXT NOT NULL
        CHECK (role IN (
            'OWNER',
            'ADMIN',
            'EDITOR',
            'RESEARCHER',
            'VIEWER'
        )),

    membership_status TEXT NOT NULL DEFAULT 'ACTIVE'
        CHECK (membership_status IN (
            'ACTIVE',
            'INVITED',
            'SUSPENDED',
            'REVOKED'
        )),

    joined_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    UNIQUE (workspace_id, user_id),
    UNIQUE (workspace_id, membership_id)
);

CREATE INDEX IF NOT EXISTS idx_mm_members_user
    ON mm.workspace_members(user_id, membership_status);

-- ============================================================
-- 3. SECURITY CONTEXT FUNCTIONS
-- ============================================================

-- The trusted API must set app.user_id from a verified identity.
-- Never accept an arbitrary identity value supplied by a client.

CREATE OR REPLACE FUNCTION mm.current_user_id()
RETURNS UUID
LANGUAGE SQL
STABLE
AS $$
    SELECT NULLIF(
        current_setting('app.user_id', true),
        ''
    )::UUID;
$$;

-- SECURITY DEFINER allows membership checks without recursively
-- triggering the membership table's own RLS policies.
-- The function owner must be a controlled, non-login role.

CREATE OR REPLACE FUNCTION mm.can_access_workspace(
    target_workspace_id UUID
)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, mm
SET row_security = off
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM mm.workspaces w
        WHERE w.workspace_id = target_workspace_id
          AND w.owner_user_id = mm.current_user_id()
    )
    OR EXISTS (
        SELECT 1
        FROM mm.workspace_members m
        WHERE m.workspace_id = target_workspace_id
          AND m.user_id = mm.current_user_id()
          AND m.membership_status = 'ACTIVE'
    );
$$;

CREATE OR REPLACE FUNCTION mm.can_edit_workspace(
    target_workspace_id UUID
)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, mm
SET row_security = off
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM mm.workspaces w
        WHERE w.workspace_id = target_workspace_id
          AND w.owner_user_id = mm.current_user_id()
    )
    OR EXISTS (
        SELECT 1
        FROM mm.workspace_members m
        WHERE m.workspace_id = target_workspace_id
          AND m.user_id = mm.current_user_id()
          AND m.membership_status = 'ACTIVE'
          AND m.role IN ('ADMIN', 'EDITOR')
    );
$$;

-- ============================================================
-- 4. INFORMATION FEEDS
-- ============================================================

CREATE TABLE IF NOT EXISTS mm.feeds (
    feed_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    workspace_id UUID NOT NULL
        REFERENCES mm.workspaces(workspace_id)
        ON DELETE CASCADE,

    name TEXT NOT NULL,
    description TEXT,

    feed_type TEXT NOT NULL
        CHECK (feed_type IN (
            'RSS',
            'WEBSITE',
            'DOCUMENT',
            'RESEARCH',
            'MANUAL',
            'INTEGRATION'
        )),

    source_url TEXT,

    processing_status TEXT NOT NULL DEFAULT 'ACTIVE'
        CHECK (processing_status IN (
            'ACTIVE',
            'PAUSED',
            'FAILED',
            'ARCHIVED'
        )),

    configuration JSONB NOT NULL DEFAULT '{}'::jsonb,

    created_by UUID NOT NULL
        REFERENCES mm.users(user_id),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    UNIQUE (workspace_id, feed_id)
);

CREATE INDEX IF NOT EXISTS idx_mm_feeds_workspace
    ON mm.feeds(workspace_id, processing_status);

-- ============================================================
-- 5. SOURCES
-- ============================================================

CREATE TABLE IF NOT EXISTS mm.sources (
    source_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    workspace_id UUID NOT NULL
        REFERENCES mm.workspaces(workspace_id)
        ON DELETE CASCADE,

    feed_id UUID,

    source_type TEXT NOT NULL
        CHECK (source_type IN (
            'WEBPAGE',
            'RSS_ITEM',
            'PDF',
            'DOCUMENT',
            'MARKDOWN',
            'PLAIN_TEXT',
            'API',
            'CONVERSATION',
            'USER_INPUT',
            'OTHER'
        )),

    title TEXT NOT NULL,
    canonical_url TEXT,

    author TEXT,
    publisher TEXT,
    published_at TIMESTAMPTZ,

    original_filename TEXT,
    object_storage_key TEXT,

    content_checksum TEXT,
    content_type TEXT,

    source_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

    ingestion_status TEXT NOT NULL DEFAULT 'NEW'
        CHECK (ingestion_status IN (
            'NEW',
            'TRIAGED',
            'PROCESSING',
            'EXTRACTED',
            'REVIEW_REQUIRED',
            'VERIFIED',
            'ARCHIVED',
            'REJECTED',
            'FAILED'
        )),

    created_by UUID NOT NULL
        REFERENCES mm.users(user_id),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    UNIQUE (workspace_id, source_id),

    FOREIGN KEY (workspace_id, feed_id)
        REFERENCES mm.feeds(workspace_id, feed_id)
        ON DELETE SET NULL (feed_id)
);

CREATE INDEX IF NOT EXISTS idx_mm_sources_workspace
    ON mm.sources(workspace_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_mm_sources_feed
    ON mm.sources(feed_id);

CREATE INDEX IF NOT EXISTS idx_mm_sources_checksum
    ON mm.sources(workspace_id, content_checksum);

CREATE INDEX IF NOT EXISTS idx_mm_sources_status
    ON mm.sources(workspace_id, ingestion_status);

-- ============================================================
-- 6. KNOWLEDGE RECORDS
-- ============================================================

CREATE TABLE IF NOT EXISTS mm.knowledge_records (
    knowledge_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    workspace_id UUID NOT NULL
        REFERENCES mm.workspaces(workspace_id)
        ON DELETE CASCADE,

    title TEXT NOT NULL,
    content TEXT NOT NULL,

    category TEXT NOT NULL DEFAULT 'GENERAL',

    epistemic_status TEXT NOT NULL DEFAULT 'UNKNOWN'
        CHECK (epistemic_status IN (
            'FACT',
            'OBSERVATION',
            'INFERENCE',
            'HYPOTHESIS',
            'OPINION',
            'UNKNOWN',
            'DISPUTED'
        )),

    verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (verification_status IN (
            'UNVERIFIED',
            'UNDER_REVIEW',
            'VERIFIED',
            'REJECTED',
            'CONTESTED'
        )),

    sensitivity TEXT NOT NULL DEFAULT 'PERSONAL'
        CHECK (sensitivity IN (
            'PUBLIC',
            'PERSONAL',
            'CONFIDENTIAL',
            'RESTRICTED'
        )),

    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

    created_by UUID NOT NULL
        REFERENCES mm.users(user_id),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    version INTEGER NOT NULL DEFAULT 1
        CHECK (version > 0),

    is_archived BOOLEAN NOT NULL DEFAULT FALSE,

    UNIQUE (workspace_id, knowledge_id)
);

CREATE INDEX IF NOT EXISTS idx_mm_knowledge_workspace
    ON mm.knowledge_records(workspace_id, category);

CREATE INDEX IF NOT EXISTS idx_mm_knowledge_status
    ON mm.knowledge_records(
        workspace_id,
        epistemic_status,
        verification_status
    );

CREATE INDEX IF NOT EXISTS idx_mm_knowledge_metadata
    ON mm.knowledge_records
    USING GIN(metadata);

-- ============================================================
-- 7. KNOWLEDGE SOURCE PROVENANCE
-- ============================================================

CREATE TABLE IF NOT EXISTS mm.knowledge_sources (
    workspace_id UUID NOT NULL,

    knowledge_id UUID NOT NULL,
    source_id UUID NOT NULL,

    relationship TEXT NOT NULL DEFAULT 'DERIVED_FROM'
        CHECK (relationship IN (
            'DERIVED_FROM',
            'REFERENCES',
            'SUPPORTS',
            'CONTRADICTS',
            'CONTEXT'
        )),

    evidence_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    PRIMARY KEY (
        workspace_id,
        knowledge_id,
        source_id,
        relationship
    ),

    FOREIGN KEY (workspace_id, knowledge_id)
        REFERENCES mm.knowledge_records(workspace_id, knowledge_id)
        ON DELETE CASCADE,

    FOREIGN KEY (workspace_id, source_id)
        REFERENCES mm.sources(workspace_id, source_id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_mm_knowledge_sources_source
    ON mm.knowledge_sources(workspace_id, source_id);

-- ============================================================
-- 8. KNOWLEDGE RELATIONSHIPS
-- ============================================================

CREATE TABLE IF NOT EXISTS mm.knowledge_relationships (
    relationship_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    workspace_id UUID NOT NULL,

    source_knowledge_id UUID NOT NULL,
    target_knowledge_id UUID NOT NULL,

    relationship_type TEXT NOT NULL
        CHECK (relationship_type IN (
            'REFERENCES',
            'SUPPORTS',
            'CONTRADICTS',
            'DERIVED_FROM',
            'RELATED_TO',
            'PART_OF',
            'DEPENDS_ON',
            'SUPERSEDES'
        )),

    description TEXT,

    created_by UUID NOT NULL
        REFERENCES mm.users(user_id),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CHECK (source_knowledge_id <> target_knowledge_id),

    FOREIGN KEY (workspace_id, source_knowledge_id)
        REFERENCES mm.knowledge_records(workspace_id, knowledge_id)
        ON DELETE CASCADE,

    FOREIGN KEY (workspace_id, target_knowledge_id)
        REFERENCES mm.knowledge_records(workspace_id, knowledge_id)
        ON DELETE CASCADE,

    UNIQUE (
        workspace_id,
        source_knowledge_id,
        target_knowledge_id,
        relationship_type
    )
);

CREATE INDEX IF NOT EXISTS idx_mm_relationship_source
    ON mm.knowledge_relationships(
        workspace_id,
        source_knowledge_id
    );

CREATE INDEX IF NOT EXISTS idx_mm_relationship_target
    ON mm.knowledge_relationships(
        workspace_id,
        target_knowledge_id
    );

-- ============================================================
-- 9. MEMORY PROPOSALS
-- ============================================================

CREATE TABLE IF NOT EXISTS mm.memory_proposals (
    proposal_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    workspace_id UUID NOT NULL
        REFERENCES mm.workspaces(workspace_id)
        ON DELETE CASCADE,

    proposed_by UUID NOT NULL
        REFERENCES mm.users(user_id),

    content TEXT NOT NULL,
    purpose TEXT,

    provenance JSONB NOT NULL DEFAULT '{}'::jsonb,

    sensitivity TEXT NOT NULL DEFAULT 'PERSONAL'
        CHECK (sensitivity IN (
            'PUBLIC',
            'PERSONAL',
            'CONFIDENTIAL',
            'RESTRICTED'
        )),

    proposal_status TEXT NOT NULL DEFAULT 'PROPOSED'
        CHECK (proposal_status IN (
            'PROPOSED',
            'PREVIEWED',
            'APPROVED',
            'COMMITTED',
            'REJECTED',
            'DEFERRED',
            'EXPIRED'
        )),

    expires_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    UNIQUE (workspace_id, proposal_id)
);

CREATE INDEX IF NOT EXISTS idx_mm_memory_proposals
    ON mm.memory_proposals(
        workspace_id,
        proposal_status,
        created_at DESC
    );

-- ============================================================
-- 10. MEMORY APPROVALS
-- ============================================================

CREATE TABLE IF NOT EXISTS mm.memory_approvals (
    approval_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    workspace_id UUID NOT NULL,
    proposal_id UUID NOT NULL,

    approver_user_id UUID NOT NULL
        REFERENCES mm.users(user_id),

    decision TEXT NOT NULL
        CHECK (decision IN (
            'APPROVE',
            'REJECT',
            'DEFER'
        )),

    decision_note TEXT,

    approval_method TEXT NOT NULL DEFAULT 'USER_ACTION'
        CHECK (approval_method IN (
            'USER_ACTION',
            'AUTHORISED_ADMIN_ACTION'
        )),

    decided_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    FOREIGN KEY (workspace_id, proposal_id)
        REFERENCES mm.memory_proposals(workspace_id, proposal_id)
        ON DELETE RESTRICT,

    UNIQUE (approval_id, workspace_id, proposal_id)
);

CREATE INDEX IF NOT EXISTS idx_mm_memory_approvals_proposal
    ON mm.memory_approvals(workspace_id, proposal_id, decided_at DESC);

-- ============================================================
-- 11. COMMITTED MEMORIES
-- ============================================================

CREATE TABLE IF NOT EXISTS mm.memories (
    memory_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    workspace_id UUID NOT NULL,
    proposal_id UUID NOT NULL UNIQUE,
    approval_id UUID NOT NULL UNIQUE,

    content TEXT NOT NULL,

    provenance JSONB NOT NULL DEFAULT '{}'::jsonb,

    sensitivity TEXT NOT NULL
        CHECK (sensitivity IN (
            'PUBLIC',
            'PERSONAL',
            'CONFIDENTIAL',
            'RESTRICTED'
        )),

    memory_status TEXT NOT NULL DEFAULT 'ACTIVE'
        CHECK (memory_status IN (
            'ACTIVE',
            'SUPERSEDED',
            'EXPIRED',
            'REVOKED'
        )),

    revision INTEGER NOT NULL DEFAULT 1
        CHECK (revision > 0),

    expires_at TIMESTAMPTZ,

    committed_by UUID NOT NULL
        REFERENCES mm.users(user_id),

    committed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    FOREIGN KEY (workspace_id, proposal_id)
        REFERENCES mm.memory_proposals(workspace_id, proposal_id)
        ON DELETE RESTRICT,

    FOREIGN KEY (approval_id, workspace_id, proposal_id)
        REFERENCES mm.memory_approvals(
            approval_id,
            workspace_id,
            proposal_id
        )
        ON DELETE RESTRICT,

    UNIQUE (workspace_id, memory_id)
);

CREATE INDEX IF NOT EXISTS idx_mm_memories_workspace
    ON mm.memories(workspace_id, memory_status);

-- ============================================================
-- 12. AUDIT EVENTS
-- ============================================================

CREATE TABLE IF NOT EXISTS mm.audit_events (
    audit_event_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    workspace_id UUID NOT NULL
        REFERENCES mm.workspaces(workspace_id)
        ON DELETE RESTRICT,

    actor_user_id UUID NOT NULL
        REFERENCES mm.users(user_id),

    action TEXT NOT NULL,

    resource_type TEXT NOT NULL,
    resource_id UUID,

    result TEXT NOT NULL
        CHECK (result IN (
            'SUCCESS',
            'FAILURE',
            'DENIED'
        )),

    event_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mm_audit_workspace_time
    ON mm.audit_events(workspace_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_mm_audit_actor
    ON mm.audit_events(actor_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_mm_audit_resource
    ON mm.audit_events(resource_type, resource_id);

-- ============================================================
-- 13. UPDATED_AT TRIGGER
-- ============================================================

CREATE OR REPLACE FUNCTION mm.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DO $$
DECLARE
    table_name TEXT;
BEGIN
    FOREACH table_name IN ARRAY ARRAY[
        'users',
        'workspaces',
        'feeds',
        'sources',
        'knowledge_records',
        'memory_proposals',
        'memories'
    ]
    LOOP
        EXECUTE format(
            'DROP TRIGGER IF EXISTS set_updated_at ON mm.%I',
            table_name
        );

        EXECUTE format(
            'CREATE TRIGGER set_updated_at
             BEFORE UPDATE ON mm.%I
             FOR EACH ROW EXECUTE FUNCTION mm.set_updated_at()',
            table_name
        );
    END LOOP;
END;
$$;

-- ============================================================
-- 14. IMMUTABILITY CONTROLS
-- ============================================================

CREATE OR REPLACE FUNCTION mm.reject_record_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION
        'This record is append-only and cannot be modified';
END;
$$;

DROP TRIGGER IF EXISTS audit_events_immutable
    ON mm.audit_events;

CREATE TRIGGER audit_events_immutable
BEFORE UPDATE OR DELETE ON mm.audit_events
FOR EACH ROW
EXECUTE FUNCTION mm.reject_record_mutation();

DROP TRIGGER IF EXISTS memory_approvals_immutable
    ON mm.memory_approvals;

CREATE TRIGGER memory_approvals_immutable
BEFORE UPDATE OR DELETE ON mm.memory_approvals
FOR EACH ROW
EXECUTE FUNCTION mm.reject_record_mutation();

-- ============================================================
-- 15. ROW-LEVEL SECURITY
-- ============================================================

ALTER TABLE mm.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE mm.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE mm.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE mm.feeds ENABLE ROW LEVEL SECURITY;
ALTER TABLE mm.sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE mm.knowledge_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE mm.knowledge_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE mm.knowledge_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE mm.memory_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE mm.memory_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE mm.memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE mm.audit_events ENABLE ROW LEVEL SECURITY;

-- Force RLS for table owners as well, except superusers and roles
-- with BYPASSRLS. Production application roles must not have BYPASSRLS.

ALTER TABLE mm.users FORCE ROW LEVEL SECURITY;
ALTER TABLE mm.workspaces FORCE ROW LEVEL SECURITY;
ALTER TABLE mm.workspace_members FORCE ROW LEVEL SECURITY;
ALTER TABLE mm.feeds FORCE ROW LEVEL SECURITY;
ALTER TABLE mm.sources FORCE ROW LEVEL SECURITY;
ALTER TABLE mm.knowledge_records FORCE ROW LEVEL SECURITY;
ALTER TABLE mm.knowledge_sources FORCE ROW LEVEL SECURITY;
ALTER TABLE mm.knowledge_relationships FORCE ROW LEVEL SECURITY;
ALTER TABLE mm.memory_proposals FORCE ROW LEVEL SECURITY;
ALTER TABLE mm.memory_approvals FORCE ROW LEVEL SECURITY;
ALTER TABLE mm.memories FORCE ROW LEVEL SECURITY;
ALTER TABLE mm.audit_events FORCE ROW LEVEL SECURITY;

-- Users can read and update their own identity record.
CREATE POLICY users_self_access
ON mm.users
FOR SELECT
USING (user_id = mm.current_user_id());

CREATE POLICY users_self_update
ON mm.users
FOR UPDATE
USING (user_id = mm.current_user_id())
WITH CHECK (user_id = mm.current_user_id());

-- Workspace access.
CREATE POLICY workspaces_select
ON mm.workspaces
FOR SELECT
USING (mm.can_access_workspace(workspace_id));

CREATE POLICY workspaces_insert
ON mm.workspaces
FOR INSERT
WITH CHECK (owner_user_id = mm.current_user_id());

CREATE POLICY workspaces_update
ON mm.workspaces
FOR UPDATE
USING (mm.can_edit_workspace(workspace_id))
WITH CHECK (mm.can_edit_workspace(workspace_id));

-- Membership access.
CREATE POLICY workspace_members_select
ON mm.workspace_members
FOR SELECT
USING (mm.can_access_workspace(workspace_id));

CREATE POLICY workspace_members_insert
ON mm.workspace_members
FOR INSERT
WITH CHECK (
    mm.can_edit_workspace(workspace_id)
    AND user_id IS NOT NULL
);

CREATE POLICY workspace_members_update
ON mm.workspace_members
FOR UPDATE
USING (mm.can_edit_workspace(workspace_id))
WITH CHECK (mm.can_edit_workspace(workspace_id));

CREATE POLICY workspace_members_delete
ON mm.workspace_members
FOR DELETE
USING (mm.can_edit_workspace(workspace_id));

-- Workspace-scoped tables.
DO $$
DECLARE
    table_name TEXT;
BEGIN
    FOREACH table_name IN ARRAY ARRAY[
        'feeds',
        'sources',
        'knowledge_records',
        'knowledge_sources',
        'knowledge_relationships',
        'memory_proposals',
        'memory_approvals',
        'memories',
        'audit_events'
    ]
    LOOP
        EXECUTE format(
            'CREATE POLICY %I ON mm.%I
             FOR SELECT
             USING (mm.can_access_workspace(workspace_id))',
            table_name || '_select',
            table_name
        );

        EXECUTE format(
            'CREATE POLICY %I ON mm.%I
             FOR INSERT
             WITH CHECK (mm.can_edit_workspace(workspace_id))',
            table_name || '_insert',
            table_name
        );
    END LOOP;
END;
$$;

-- Updates are allowed only on mutable workspace records.
DO $$
DECLARE
    table_name TEXT;
BEGIN
    FOREACH table_name IN ARRAY ARRAY[
        'feeds',
        'sources',
        'knowledge_records',
        'memory_proposals',
        'memories'
    ]
    LOOP
        EXECUTE format(
            'CREATE POLICY %I ON mm.%I
             FOR UPDATE
             USING (mm.can_edit_workspace(workspace_id))
             WITH CHECK (mm.can_edit_workspace(workspace_id))',
            table_name || '_update',
            table_name
        );
    END LOOP;
END;
$$;

-- Deletion is restricted to mutable records.
-- Approval and audit records are intentionally not deletable
-- through ordinary application roles.

DO $$
DECLARE
    table_name TEXT;
BEGIN
    FOREACH table_name IN ARRAY ARRAY[
        'feeds',
        'sources',
        'knowledge_records',
        'knowledge_sources',
        'knowledge_relationships',
        'memory_proposals'
    ]
    LOOP
        EXECUTE format(
            'CREATE POLICY %I ON mm.%I
             FOR DELETE
             USING (mm.can_edit_workspace(workspace_id))',
            table_name || '_delete',
            table_name
        );
    END LOOP;
END;
$$;

-- ============================================================
-- 16. SECURITY NOTES
-- ============================================================

COMMENT ON SCHEMA mm IS
'MirrorME Civ1FEED personal knowledge and research data schema';

COMMENT ON TABLE mm.memory_proposals IS
'Proposed memories. Proposal creation does not constitute approval.';

COMMENT ON TABLE mm.memory_approvals IS
'Append-only approval decisions for memory proposals.';

COMMENT ON TABLE mm.memories IS
'Committed memory records linked to a specific approval decision.';

COMMENT ON TABLE mm.audit_events IS
'Append-only audit records for workspace operations.';

COMMENT ON COLUMN mm.sources.object_storage_key IS
'Reference to an authorised object-storage location; not a public URL.';

COMMENT ON COLUMN mm.knowledge_records.epistemic_status IS
'Classification of the knowledge claim, not proof of its truth.';

COMMIT;

-- ============================================================
-- END OF MIRRORME CORE SCHEMA
-- ============================================================
