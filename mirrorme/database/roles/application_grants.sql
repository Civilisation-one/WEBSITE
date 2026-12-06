-- ============================================================
-- MirrorME Civ1FEED v1.0
-- File: mirrorme/database/roles/application_grants.sql
-- Document ID: MM-CF-DB-GRANTS-001
-- Target: PostgreSQL 15+
--
-- Reference least-privilege grants for the application role
-- groups created by 0002_mirrorme_memory_commit_guard.sql.
-- Apply after migrations. Used by the security test suite.
--
-- Login roles are NOT created here. Create one login per
-- service and grant it membership of exactly one group:
--
--   CREATE ROLE mirrorme_api LOGIN PASSWORD '...' IN ROLE mm_backend;
--
-- Never place a login in mm_ai_service together with
-- mm_backend or mm_human_approval_api.
-- ============================================================

BEGIN;

-- Backend and AI services: ordinary workspace data.
GRANT SELECT ON ALL TABLES IN SCHEMA mm
TO mm_backend, mm_ai_service;

GRANT INSERT, UPDATE, DELETE ON
    mm.feeds,
    mm.sources,
    mm.knowledge_records,
    mm.knowledge_sources,
    mm.knowledge_relationships,
    mm.memory_proposals
TO mm_backend, mm_ai_service;

GRANT INSERT ON mm.audit_events
TO mm_backend, mm_ai_service;

-- Backend only: workspace administration.
GRANT INSERT, UPDATE ON mm.workspaces TO mm_backend;
GRANT INSERT, UPDATE, DELETE ON mm.workspace_members TO mm_backend;
GRANT UPDATE (display_name, email, updated_at) ON mm.users TO mm_backend;

-- Human approval service: read what it shows the user.
GRANT SELECT ON
    mm.memory_proposals,
    mm.memory_approvals,
    mm.workspaces,
    mm.workspace_members
TO mm_human_approval_api;

-- Deliberately absent for every group:
--   INSERT / UPDATE / DELETE / TRUNCATE on mm.memories
--   INSERT / UPDATE / DELETE / TRUNCATE on mm.memory_approvals
--   UPDATE / DELETE / TRUNCATE on mm.audit_events

COMMIT;
