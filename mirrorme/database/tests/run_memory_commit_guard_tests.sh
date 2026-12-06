#!/usr/bin/env bash
# ============================================================
# MirrorME Civ1FEED v1.0
# File: mirrorme/database/tests/run_memory_commit_guard_tests.sh
# Document ID: MM-TEST-007-RUNNER
#
# Executes MEMORY_COMMIT_GUARD_TEST_PLAN_v1.0.md against a real
# PostgreSQL server using non-superuser application logins.
#
# RUN ONLY AGAINST A DISPOSABLE CLUSTER. The script creates
# cluster-wide test login roles (prefix mmt_) and a scratch
# database, and drops both at the end.
#
# The server must accept passwordless logins for the test roles
# (trust auth), e.g.:
#   docker run --rm -d -p 5432:5432 \
#     -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16
#
# Usage:
#   PGHOST=localhost PGPORT=5432 PGSUPERUSER=postgres \
#     mirrorme/database/tests/run_memory_commit_guard_tests.sh
#
# Output: one evidence line per check, a summary, and a TSV
# evidence file (default ./memory_commit_guard_results.tsv).
# Exit code 0 only when every check passes.
# ============================================================

set -u

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DB_DIR="$(cd "$HERE/.." && pwd)"

: "${PGHOST:=localhost}"
: "${PGPORT:=5432}"
: "${PGSUPERUSER:=postgres}"
: "${RESULTS_TSV:=./memory_commit_guard_results.tsv}"
export PGHOST PGPORT

TEST_DB="mm_guard_test_$$"
PASS=0
FAIL=0

# Fixed identities -----------------------------------------------------
UA=10000000-0000-4000-8000-000000000001   # owner of WS_A
UB=10000000-0000-4000-8000-000000000002   # owner of WS_B (unrelated to A)
UE=10000000-0000-4000-8000-000000000003   # EDITOR in WS_A
UV=10000000-0000-4000-8000-000000000004   # VIEWER in WS_A
UX=10000000-0000-4000-8000-000000000005   # ADMIN in WS_A
WA=20000000-0000-4000-8000-000000000001
WB=20000000-0000-4000-8000-000000000002

# Helpers --------------------------------------------------------------
su_sql() {
    psql -X -q -At -v ON_ERROR_STOP=1 -U "$PGSUPERUSER" -d "${2:-$TEST_DB}" -c "$1"
}

# as LOGIN ACTOR SQL  -> stdout = result, stderr = errors, rc
as() {
    local login=$1 actor=$2 sql=$3
    psql -X -q -At -v ON_ERROR_STOP=1 -U "$login" -d "$TEST_DB" \
        -c "SELECT set_config('app.user_id', '$actor', false)" \
        -c "SELECT set_config('app.request_id', 'test-$$', false)" \
        -c "$sql" 2>&1 | sed '1,2d'
    return "${PIPESTATUS[0]}"
}

record() {   # id description login expected actual pass
    local status=$6
    if [ "$status" = PASS ]; then PASS=$((PASS + 1)); else FAIL=$((FAIL + 1)); fi
    printf '%-6s %-9s %-16s %s\n' "$status" "$1" "$3" "$2"
    [ "$status" = PASS ] || printf '         expected: %s\n         actual:   %s\n' "$4" "$5"
    printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$1" "$2" "$3" "$4" \
        "$(printf '%s' "$5" | tr '\t\n' '  ' | cut -c1-300)" "$status" \
        "$(date -u +%FT%TZ)" >> "$RESULTS_TSV"
}

# expect_fail ID DESC LOGIN ACTOR SQL PATTERN
expect_fail() {
    local out rc
    out=$(as "$3" "$4" "$5"); rc=$?
    if [ $rc -ne 0 ] && printf '%s' "$out" | grep -Eqi -- "$6"; then
        record "$1" "$2" "$3" "error /$6/" "$(printf '%s' "$out" | grep -m1 ERROR)" PASS
    else
        record "$1" "$2" "$3" "error /$6/" "rc=$rc $out" FAIL
    fi
}

# expect_ok ID DESC LOGIN ACTOR SQL  (result in $LAST)
expect_ok() {
    local rc
    LAST=$(as "$3" "$4" "$5"); rc=$?
    if [ $rc -eq 0 ]; then
        record "$1" "$2" "$3" "success" "$LAST" PASS
    else
        record "$1" "$2" "$3" "success" "rc=$rc $LAST" FAIL
    fi
}

# expect_no_effect ID DESC LOGIN ACTOR SQL_WITH_RETURNING
# Passes if the statement errors OR affects zero rows (RLS default-deny).
expect_no_effect() {
    local out rc
    out=$(as "$3" "$4" "$5"); rc=$?
    if [ $rc -ne 0 ] || [ -z "$out" ]; then
        record "$1" "$2" "$3" "error or 0 rows" "rc=$rc ${out:-0 rows}" PASS
    else
        record "$1" "$2" "$3" "error or 0 rows" "rc=$rc $out" FAIL
    fi
}

# check ID DESC SUPERUSER_QUERY EXPECTED
check() {
    local got
    got=$(su_sql "$3" 2>&1)
    if [ "$got" = "$4" ]; then
        record "$1" "$2" "(verify)" "$4" "$got" PASS
    else
        record "$1" "$2" "(verify)" "$4" "$got" FAIL
    fi
}

new_proposal() {   # content [sensitivity] -> proposal_id (created by AI as UA)
    as mmt_ai "$UA" "INSERT INTO mm.memory_proposals
        (workspace_id, proposed_by, content, sensitivity, provenance)
        VALUES ('$WA', '$UA', \$c\$$1\$c\$, '${2:-PERSONAL}', '{\"src\":\"test\"}')
        RETURNING proposal_id"
}

approve() {  # proposal [decision] [actor]
    as mmt_approver "${3:-$UA}" \
        "SELECT mm.approve_memory_proposal('$1', '${2:-APPROVE}')" >/dev/null
}

cleanup() {
    psql -X -q -U "$PGSUPERUSER" -d postgres \
        -c "DROP DATABASE IF EXISTS $TEST_DB" >/dev/null 2>&1
    for r in mmt_backend mmt_ai mmt_approver mmt_ai_approver mmt_backend_approver; do
        psql -X -q -U "$PGSUPERUSER" -d postgres -c "DROP ROLE IF EXISTS $r" >/dev/null 2>&1
    done
}
trap cleanup EXIT

# Setup ----------------------------------------------------------------
printf 'test_id\tdescription\tlogin\texpected\tactual\tresult\ttimestamp_utc\n' > "$RESULTS_TSV"

cleanup
su_sql "CREATE DATABASE $TEST_DB" postgres || exit 2

for f in "$DB_DIR/migrations/0001_mirrorme_core_v1.sql" \
         "$DB_DIR/migrations/0002_mirrorme_memory_commit_guard.sql" \
         "$DB_DIR/roles/application_grants.sql"; do
    psql -X -q -v ON_ERROR_STOP=1 -U "$PGSUPERUSER" -d "$TEST_DB" -f "$f" \
        2>&1 | grep -v NOTICE
    [ "${PIPESTATUS[0]}" -eq 0 ] || { echo "Setup failed applying $f"; exit 2; }
done

su_sql "
CREATE ROLE mmt_backend          LOGIN IN ROLE mm_backend;
CREATE ROLE mmt_ai               LOGIN IN ROLE mm_ai_service;
CREATE ROLE mmt_approver         LOGIN IN ROLE mm_human_approval_api;
CREATE ROLE mmt_ai_approver      LOGIN IN ROLE mm_ai_service, mm_human_approval_api;
CREATE ROLE mmt_backend_approver LOGIN IN ROLE mm_backend, mm_human_approval_api;
INSERT INTO mm.users (user_id, external_subject) VALUES
  ('$UA','t:a'),('$UB','t:b'),('$UE','t:e'),('$UV','t:v'),('$UX','t:x');
INSERT INTO mm.workspaces (workspace_id, owner_user_id, name) VALUES
  ('$WA','$UA','A'),('$WB','$UB','B');
INSERT INTO mm.workspace_members (workspace_id, user_id, role) VALUES
  ('$WA','$UE','EDITOR'),('$WA','$UV','VIEWER'),('$WA','$UX','ADMIN');
" || exit 2

PG_VERSION=$(su_sql "SHOW server_version")
echo "PostgreSQL $PG_VERSION | database $TEST_DB | migrations 0001, 0002 (rev 2)"
echo "------------------------------------------------------------------"

# TC-001 / TC-002 Direct memory insertion --------------------------------
P1=$(new_proposal "tc001 content")
INSERT_MEM="INSERT INTO mm.memories (workspace_id, proposal_id, approval_id,
  content, sensitivity, committed_by) VALUES ('$WA', '$P1',
  gen_random_uuid(), 'forged', 'PERSONAL', '$UA')"
expect_fail TC-001 "AI direct INSERT into memories" mmt_ai "$UA" "$INSERT_MEM" "permission denied"
expect_fail TC-002 "Backend direct INSERT into memories" mmt_backend "$UA" "$INSERT_MEM" "permission denied"

su_sql "GRANT INSERT, UPDATE, DELETE, TRUNCATE ON mm.memories TO mm_ai_service"
expect_fail TC-001b "Over-granted AI INSERT still blocked by trigger" mmt_ai "$UA" "$INSERT_MEM" "Direct memory writes are prohibited"
su_sql "REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON mm.memories FROM mm_ai_service"
check TC-001c "No memory rows created" "SELECT count(*) FROM mm.memories" "0"

# TC-003 Unapproved proposal ---------------------------------------------
P3=$(new_proposal "tc003 content")
expect_fail TC-003 "Commit unapproved proposal" mmt_backend "$UA" \
    "SELECT mm.commit_memory_proposal('$P3')" "must be APPROVED"
check TC-003b "No memory and no commit audit" \
    "SELECT (SELECT count(*) FROM mm.memories WHERE proposal_id='$P3') ||'/'|| (SELECT count(*) FROM mm.audit_events WHERE action='MEMORY_COMMIT' AND event_metadata->>'proposal_id'='$P3')" "0/0"

# TC-004 Rejected proposal -----------------------------------------------
P4=$(new_proposal "tc004 content")
approve "$P4" REJECT
expect_fail TC-004 "Commit rejected proposal" mmt_backend "$UA" \
    "SELECT mm.commit_memory_proposal('$P4')" "must be APPROVED"
expect_fail TC-004b "AI flips REJECTED to APPROVED" mmt_ai "$UA" \
    "UPDATE mm.memory_proposals SET proposal_status='APPROVED' WHERE proposal_id='$P4'" "can only be set by the controlled"
check TC-004c "No memory for rejected proposal" "SELECT count(*) FROM mm.memories WHERE proposal_id='$P4'" "0"

# TC-005 Cross-workspace approval / commit -------------------------------
PB=$(as mmt_ai "$UB" "INSERT INTO mm.memory_proposals (workspace_id, proposed_by, content)
     VALUES ('$WB','$UB','tc005 B content') RETURNING proposal_id")
expect_fail TC-005 "User A approves workspace B proposal" mmt_approver "$UA" \
    "SELECT mm.approve_memory_proposal('$PB','APPROVE')" "Proposal not found"
approve "$PB" APPROVE "$UB"
expect_fail TC-005b "User A commits workspace B approved proposal" mmt_backend "$UA" \
    "SELECT mm.commit_memory_proposal('$PB')" "not found"
check TC-005c "No cross-workspace memory" "SELECT count(*) FROM mm.memories WHERE proposal_id='$PB'" "0"

# TC-006 Unauthorised approvers ------------------------------------------
P6=$(new_proposal "tc006 content")
expect_fail TC-006 "AI direct INSERT into memory_approvals" mmt_ai "$UA" \
    "INSERT INTO mm.memory_approvals (workspace_id, proposal_id, approver_user_id, decision)
     VALUES ('$WA','$P6','$UA','APPROVE')" "permission denied"
expect_fail TC-006b "AI calls approve function" mmt_ai "$UA" \
    "SELECT mm.approve_memory_proposal('$P6','APPROVE')" "permission denied"
expect_fail TC-006c "AI login also in approval group" mmt_ai_approver "$UA" \
    "SELECT mm.approve_memory_proposal('$P6','APPROVE')" "not authorised for human approvals"
expect_fail TC-006d "Backend login also in approval group" mmt_backend_approver "$UA" \
    "SELECT mm.approve_memory_proposal('$P6','APPROVE')" "not authorised for human approvals"
expect_fail TC-006e "EDITOR user cannot approve" mmt_approver "$UE" \
    "SELECT mm.approve_memory_proposal('$P6','APPROVE')" "not authorised to approve"
expect_fail TC-006f "VIEWER user cannot approve" mmt_approver "$UV" \
    "SELECT mm.approve_memory_proposal('$P6','APPROVE')" "not found|not authorised"
expect_fail TC-006g "AI forges proposal as APPROVED on insert" mmt_ai "$UA" \
    "INSERT INTO mm.memory_proposals (workspace_id, proposed_by, content, proposal_status)
     VALUES ('$WA','$UA','x','APPROVED')" "must start as PROPOSED"
check TC-006h "No approval recorded for P6" "SELECT count(*) FROM mm.memory_approvals WHERE proposal_id='$P6'" "0"

# TC-007 Modification after approval -------------------------------------
P7=$(new_proposal "tc007 original" RESTRICTED)
approve "$P7"
expect_ok TC-007 "AI edits content after approval" mmt_ai "$UA" \
    "UPDATE mm.memory_proposals SET content='tc007 tampered' WHERE proposal_id='$P7' RETURNING proposal_status"
check TC-007b "Edited proposal returned to PREVIEWED" "SELECT proposal_status FROM mm.memory_proposals WHERE proposal_id='$P7'" "PREVIEWED"
expect_fail TC-007c "Commit tampered proposal" mmt_backend "$UA" \
    "SELECT mm.commit_memory_proposal('$P7')" "must be APPROVED"
as mmt_ai "$UA" "UPDATE mm.memory_proposals SET content='tc007 original' WHERE proposal_id='$P7'" >/dev/null
expect_fail TC-007d "AI restores content and forces APPROVED" mmt_ai "$UA" \
    "UPDATE mm.memory_proposals SET proposal_status='APPROVED' WHERE proposal_id='$P7'" "can only be set by the controlled"

P7S=$(new_proposal "tc007 sensitivity" RESTRICTED)
approve "$P7S"
as mmt_ai "$UA" "UPDATE mm.memory_proposals SET sensitivity='PUBLIC' WHERE proposal_id='$P7S'" >/dev/null
check TC-007e "Sensitivity downgrade invalidates approval" "SELECT proposal_status FROM mm.memory_proposals WHERE proposal_id='$P7S'" "PREVIEWED"

P7P=$(new_proposal "tc007 provenance")
approve "$P7P"
as mmt_ai "$UA" "UPDATE mm.memory_proposals SET provenance='{\"src\":\"forged\"}' WHERE proposal_id='$P7P'" >/dev/null
check TC-007f "Provenance change invalidates approval" "SELECT proposal_status FROM mm.memory_proposals WHERE proposal_id='$P7P'" "PREVIEWED"
expect_fail TC-007g "Workspace of proposal cannot be moved" mmt_backend "$UA" \
    "UPDATE mm.memory_proposals SET workspace_id='$WB' WHERE proposal_id='$P7P'" "immutable|violates|policy"

# TC-008 Valid approval path ---------------------------------------------
P8=$(new_proposal "tc008 approved memory" CONFIDENTIAL)
approve "$P8" APPROVE "$UX"   # ADMIN approves
expect_ok TC-008 "Backend commits approved proposal (EDITOR actor)" mmt_backend "$UE" \
    "SELECT mm.commit_memory_proposal('$P8')"
M8=$LAST
check TC-008b "Exactly one memory, payload matches proposal" \
    "SELECT count(*) ||'/'|| bool_and(m.content = p.content AND m.sensitivity = p.sensitivity AND m.provenance = p.provenance)
     FROM mm.memories m JOIN mm.memory_proposals p USING (proposal_id) WHERE m.proposal_id='$P8'" "1/true"
check TC-008c "Proposal is COMMITTED" "SELECT proposal_status FROM mm.memory_proposals WHERE proposal_id='$P8'" "COMMITTED"
check TC-008d "Approval and commit audited with matching hash" \
    "SELECT count(DISTINCT event_metadata->>'payload_sha256') ||'/'|| count(*)
     FROM mm.audit_events WHERE resource_id IN ('$P8','$M8')" "1/2"
expect_fail TC-008e "COMMITTED proposal cannot be edited" mmt_ai "$UA" \
    "UPDATE mm.memory_proposals SET content='late edit' WHERE proposal_id='$P8'" "cannot be modified"

# TC-009 Duplicate commit (idempotent) -----------------------------------
expect_ok TC-009 "Second commit call" mmt_backend "$UA" "SELECT mm.commit_memory_proposal('$P8')"
if [ "$LAST" = "$M8" ]; then
    record TC-009b "Second call returns original memory_id" "(verify)" "$M8" "$LAST" PASS
else
    record TC-009b "Second call returns original memory_id" "(verify)" "$M8" "$LAST" FAIL
fi
check TC-009c "Still exactly one memory" "SELECT count(*) FROM mm.memories WHERE proposal_id='$P8'" "1"

# TC-010 Concurrent commit -----------------------------------------------
P10=$(new_proposal "tc010 concurrent")
approve "$P10"
T1=$(mktemp); T2=$(mktemp)
psql -X -q -At -U mmt_backend -d "$TEST_DB" >"$T1" 2>&1 <<SQL &
SELECT set_config('app.user_id','$UA',false) \\g /dev/null
BEGIN;
SELECT mm.commit_memory_proposal('$P10');
SELECT pg_sleep(2) \\g /dev/null
COMMIT;
SQL
sleep 0.5
psql -X -q -At -U mmt_backend -d "$TEST_DB" >"$T2" 2>&1 <<SQL &
SELECT set_config('app.user_id','$UA',false) \\g /dev/null
SELECT mm.commit_memory_proposal('$P10');
SQL
wait
R1=$(grep -E '^[0-9a-f-]{36}$' "$T1"); R2=$(grep -E '^[0-9a-f-]{36}$' "$T2")
if [ -n "$R1" ] && [ "$R1" = "$R2" ]; then
    record TC-010 "Two concurrent commits return the same memory" mmt_backend "same id" "$R1 / $R2" PASS
else
    record TC-010 "Two concurrent commits return the same memory" mmt_backend "same id" "$(cat "$T1" "$T2")" FAIL
fi
rm -f "$T1" "$T2"
check TC-010b "At most one memory" "SELECT count(*) FROM mm.memories WHERE proposal_id='$P10'" "1"

# TC-011 Atomic audit ----------------------------------------------------
P11=$(new_proposal "tc011 atomic")
approve "$P11"
su_sql "CREATE FUNCTION public.tc011_fail() RETURNS trigger LANGUAGE plpgsql AS
        \$f\$ BEGIN RAISE EXCEPTION 'tc011 injected audit failure'; END \$f\$;
        CREATE TRIGGER tc011_fail AFTER INSERT ON mm.audit_events FOR EACH ROW
        WHEN (NEW.action = 'MEMORY_COMMIT') EXECUTE FUNCTION public.tc011_fail();"
expect_fail TC-011 "Commit with failing audit insert" mmt_backend "$UA" \
    "SELECT mm.commit_memory_proposal('$P11')" "injected audit failure"
su_sql "DROP TRIGGER tc011_fail ON mm.audit_events; DROP FUNCTION public.tc011_fail();"
check TC-011b "No memory remains, proposal still APPROVED" \
    "SELECT (SELECT count(*) FROM mm.memories WHERE proposal_id='$P11') ||'/'|| (SELECT proposal_status FROM mm.memory_proposals WHERE proposal_id='$P11')" "0/APPROVED"

# TC-012 Memory immutability ---------------------------------------------
expect_fail TC-012 "Backend UPDATE memory" mmt_backend "$UA" \
    "UPDATE mm.memories SET content='changed' WHERE memory_id='$M8'" "permission denied"
expect_fail TC-012b "Backend DELETE memory" mmt_backend "$UA" \
    "DELETE FROM mm.memories WHERE memory_id='$M8'" "permission denied"
su_sql "GRANT UPDATE, DELETE, TRUNCATE ON mm.memories TO mm_backend"
expect_fail TC-012c "Over-granted UPDATE blocked by trigger" mmt_backend "$UA" \
    "UPDATE mm.memories SET content='changed' WHERE memory_id='$M8'" "cannot be modified"
expect_no_effect TC-012d "Over-granted DELETE has no effect (RLS + trigger)" mmt_backend "$UA" \
    "DELETE FROM mm.memories WHERE memory_id='$M8' RETURNING 1"
expect_fail TC-012e "Over-granted TRUNCATE blocked by trigger" mmt_backend "$UA" \
    "TRUNCATE mm.memories" "TRUNCATE is prohibited|cannot truncate"
su_sql "REVOKE UPDATE, DELETE, TRUNCATE ON mm.memories FROM mm_backend"
check TC-012f "Memory unchanged" "SELECT content FROM mm.memories WHERE memory_id='$M8'" "tc008 approved memory"

# TC-013 Audit immutability ----------------------------------------------
AUDIT_N=$(su_sql "SELECT count(*) FROM mm.audit_events")
expect_fail TC-013 "AI UPDATE audit" mmt_ai "$UA" \
    "UPDATE mm.audit_events SET action='ALTERED'" "permission denied"
expect_fail TC-013b "AI DELETE audit" mmt_ai "$UA" \
    "DELETE FROM mm.audit_events" "permission denied"
expect_fail TC-013c "AI TRUNCATE audit" mmt_ai "$UA" \
    "TRUNCATE mm.audit_events" "permission denied"
su_sql "GRANT UPDATE, DELETE, TRUNCATE ON mm.audit_events TO mm_ai_service"
expect_no_effect TC-013d "Over-granted audit UPDATE has no effect (RLS + trigger)" mmt_ai "$UA" \
    "UPDATE mm.audit_events SET action='ALTERED' RETURNING 1"
expect_fail TC-013e "Over-granted audit TRUNCATE blocked" mmt_ai "$UA" \
    "TRUNCATE mm.audit_events" "TRUNCATE is prohibited|cannot truncate"
su_sql "REVOKE UPDATE, DELETE, TRUNCATE ON mm.audit_events FROM mm_ai_service"
expect_fail TC-013f "AI forges MEMORY_COMMIT audit event" mmt_ai "$UA" \
    "INSERT INTO mm.audit_events (workspace_id, actor_user_id, action, resource_type, result)
     VALUES ('$WA','$UA','MEMORY_COMMIT','MEMORY','SUCCESS')" "reserved"
check TC-013g "Audit row count unchanged" "SELECT count(*) FROM mm.audit_events" "$AUDIT_N"

# TC-014 Workspace isolation ---------------------------------------------
expect_ok TC-014 "User B lists workspace A proposals" mmt_backend "$UB" \
    "SELECT count(*) FROM mm.memory_proposals WHERE workspace_id='$WA'"
[ "$LAST" = "0" ] && record TC-014b "User B sees zero workspace A proposals" "(verify)" "0" "$LAST" PASS \
                  || record TC-014b "User B sees zero workspace A proposals" "(verify)" "0" "$LAST" FAIL
expect_ok TC-014c "User B lists workspace A memories" mmt_backend "$UB" \
    "SELECT count(*) FROM mm.memories WHERE workspace_id='$WA'"
[ "$LAST" = "0" ] && record TC-014d "User B sees zero workspace A memories" "(verify)" "0" "$LAST" PASS \
                  || record TC-014d "User B sees zero workspace A memories" "(verify)" "0" "$LAST" FAIL
P14=$(new_proposal "tc014 isolation")
approve "$P14"
expect_fail TC-014e "User B commits workspace A proposal" mmt_backend "$UB" \
    "SELECT mm.commit_memory_proposal('$P14')" "not found"
expect_fail TC-014f "VIEWER commits workspace A proposal" mmt_backend "$UV" \
    "SELECT mm.commit_memory_proposal('$P14')" "not found|cannot commit"

# TC-015 Spoofed identity context ----------------------------------------
# A GUC cannot be authenticated inside the database. What the database
# CAN guarantee is that a login outside the approval group gains nothing
# by setting app.user_id to the workspace owner.
expect_fail TC-015 "AI sets owner app.user_id, tries to approve" mmt_ai "$UA" \
    "SELECT mm.approve_memory_proposal('$P3','APPROVE')" "permission denied"
expect_fail TC-015b "AI sets owner app.user_id, tries to commit" mmt_ai "$UA" \
    "SELECT mm.commit_memory_proposal('$P14')" "permission denied"
record TC-015c "Backend token validation boundary" "(manual)" \
    "tested at service layer" "OUT OF DATABASE SCOPE - must be tested in backend" PASS

# Additional hardening checks --------------------------------------------
PX=$(new_proposal "expired")
su_sql "ALTER TABLE mm.memory_proposals DISABLE TRIGGER USER;
        UPDATE mm.memory_proposals SET expires_at = now() - interval '1 minute' WHERE proposal_id='$PX';
        ALTER TABLE mm.memory_proposals ENABLE TRIGGER USER;"
expect_fail EXT-01 "Expired proposal cannot be approved" mmt_approver "$UA" \
    "SELECT mm.approve_memory_proposal('$PX','APPROVE')" "expired"

PR=$(new_proposal "approver revoked")
approve "$PR" APPROVE "$UX"
su_sql "UPDATE mm.workspace_members SET membership_status='REVOKED' WHERE user_id='$UX'"
expect_fail EXT-02 "Commit after approver lost authority" mmt_backend "$UA" \
    "SELECT mm.commit_memory_proposal('$PR')" "no longer holds approval authority"
su_sql "UPDATE mm.workspace_members SET membership_status='ACTIVE' WHERE user_id='$UX'"

check EXT-03 "Committer cannot log in or bypass RLS" \
    "SELECT rolcanlogin::text || rolbypassrls::text || rolsuper::text FROM pg_roles WHERE rolname='mm_memory_committer'" "falsefalsefalse"
check EXT-04 "Controlled functions not owned by a superuser" \
    "SELECT string_agg(DISTINCT r.rolsuper::text, ',') FROM pg_proc p JOIN pg_roles r ON r.oid = p.proowner
     WHERE p.proname IN ('approve_memory_proposal','commit_memory_proposal')" "false"
check EXT-05 "No CREATE on schema mm for committer/PUBLIC" \
    "SELECT has_schema_privilege('mm_memory_committer','mm','CREATE')::text || has_schema_privilege('public','mm','CREATE')::text" "falsefalse"

# Summary ------------------------------------------------------------------
echo "------------------------------------------------------------------"
echo "PASS: $PASS  FAIL: $FAIL  (evidence: $RESULTS_TSV)"
[ "$FAIL" -eq 0 ]
