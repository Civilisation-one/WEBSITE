-- C1-WEB-V2-001: Global Node Registry foundation.
-- Scope: canonical countries, node identities, provenance, attestations,
-- telemetry metadata and append-only registry audit events.
-- Admission and mutations are server-controlled; no client write policies
-- are created in this migration.

begin;

create extension if not exists pgcrypto with schema public;

create table if not exists public.registry_sources (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (length(btrim(provider)) between 1 and 160),
  dataset_identifier text not null check (length(btrim(dataset_identifier)) between 1 and 200),
  source_uri text check (source_uri is null or source_uri ~ '^https://'),
  source_version text,
  retrieved_at timestamptz,
  content_sha256 text check (content_sha256 is null or content_sha256 ~ '^[a-f0-9]{64}$'),
  methodology text,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  unique (provider, dataset_identifier, source_version)
);

create table if not exists public.registry_countries (
  id uuid primary key default gen_random_uuid(),
  iso2 char(2) not null unique check (iso2 ~ '^[A-Z]{2}$'),
  iso3 char(3) not null unique check (iso3 ~ '^[A-Z]{3}$'),
  numeric_code char(3) unique check (numeric_code is null or numeric_code ~ '^[0-9]{3}$'),
  name text not null check (length(btrim(name)) between 1 and 160),
  official_name text check (official_name is null or length(official_name) <= 240),
  region text check (region is null or length(region) <= 100),
  subregion text check (subregion is null or length(subregion) <= 120),
  capital_name text check (capital_name is null or length(capital_name) <= 160),
  capital_latitude double precision check (capital_latitude is null or capital_latitude between -90 and 90),
  capital_longitude double precision check (capital_longitude is null or capital_longitude between -180 and 180),
  classification text not null default 'COUNTRY'
    check (classification in ('COUNTRY','TERRITORY','DISPUTED','OTHER')),
  source_id uuid references public.registry_sources(id) on delete restrict,
  verification_status text not null default 'UNVERIFIED'
    check (verification_status in ('UNVERIFIED','PENDING_REVIEW','VERIFIED','REJECTED','EXPIRED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((capital_latitude is null) = (capital_longitude is null))
);

create table if not exists public.registry_nodes (
  id uuid primary key default gen_random_uuid(),
  node_code text not null unique check (node_code ~ '^C1-[A-Z0-9][A-Z0-9-]{2,62}$'),
  node_type text not null check (node_type in (
    'CAPITAL','MEMBER','INSTITUTION','RESEARCH','INFRASTRUCTURE',
    'OBSERVER','GOVERNANCE','CENTRE'
  )),
  country_id uuid references public.registry_countries(id) on delete restrict,
  parent_node_id uuid references public.registry_nodes(id) on delete set null,
  display_name text not null check (length(btrim(display_name)) between 1 and 160),
  description text check (description is null or length(description) <= 2000),
  operator_id uuid references auth.users(id) on delete set null,
  lifecycle_status text not null default 'PENDING'
    check (lifecycle_status in ('DRAFT','PENDING','ACTIVE','SUSPENDED','RETIRED')),
  verification_status text not null default 'UNVERIFIED'
    check (verification_status in ('UNVERIFIED','PENDING_REVIEW','VERIFIED','REJECTED','EXPIRED','REVOKED')),
  visibility text not null default 'PRIVATE'
    check (visibility in ('PUBLIC','MEMBERS','PRIVATE')),
  public_latitude double precision check (public_latitude is null or public_latitude between -90 and 90),
  public_longitude double precision check (public_longitude is null or public_longitude between -180 and 180),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((public_latitude is null) = (public_longitude is null)),
  check (parent_node_id is null or parent_node_id <> id)
);

create table if not exists public.registry_node_capabilities (
  id uuid primary key default gen_random_uuid(),
  node_id uuid not null references public.registry_nodes(id) on delete restrict,
  capability_code text not null check (capability_code ~ '^[A-Z0-9][A-Z0-9_.-]{1,79}$'),
  capability_value jsonb not null,
  measurement_unit text check (measurement_unit is null or length(measurement_unit) <= 32),
  source_id uuid references public.registry_sources(id) on delete restrict,
  verification_status text not null default 'UNVERIFIED'
    check (verification_status in ('UNVERIFIED','PENDING_REVIEW','VERIFIED','REJECTED','EXPIRED')),
  recorded_at timestamptz not null default now(),
  unique (node_id, capability_code, recorded_at)
);

create table if not exists public.registry_node_attestations (
  id uuid primary key default gen_random_uuid(),
  node_id uuid not null references public.registry_nodes(id) on delete restrict,
  attestation_type text not null
    check (attestation_type in ('IDENTITY','OWNERSHIP','INSTITUTIONAL','KEY_CONTROL','INFRASTRUCTURE')),
  public_key_fingerprint text check (
    public_key_fingerprint is null or public_key_fingerprint ~ '^[a-f0-9]{32,128}$'
  ),
  issuer_user_id uuid references auth.users(id) on delete set null,
  source_id uuid references public.registry_sources(id) on delete restrict,
  evidence_sha256 text check (evidence_sha256 is null or evidence_sha256 ~ '^[a-f0-9]{64}$'),
  issued_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  status text not null default 'PENDING'
    check (status in ('PENDING','VALID','REJECTED','EXPIRED','REVOKED')),
  check (expires_at is null or expires_at > issued_at),
  check (revoked_at is null or revoked_at >= issued_at)
);

create table if not exists public.registry_node_telemetry (
  id uuid primary key default gen_random_uuid(),
  node_id uuid not null references public.registry_nodes(id) on delete restrict,
  metric_code text not null check (metric_code ~ '^[A-Z0-9][A-Z0-9_.-]{1,79}$'),
  metric_value numeric not null,
  metric_unit text not null check (length(btrim(metric_unit)) between 1 and 32),
  observed_at timestamptz not null,
  received_at timestamptz not null default now(),
  source_id uuid references public.registry_sources(id) on delete restrict,
  quality_status text not null default 'UNVERIFIED'
    check (quality_status in ('LIVE','STALE','UNAVAILABLE','SIMULATED','ESTIMATED','PARTIAL','INVALID','UNVERIFIED')),
  signature_reference text check (signature_reference is null or length(signature_reference) <= 512)
);

create table if not exists public.registry_audit_events (
  id bigint generated always as identity primary key,
  entity_type text not null check (entity_type in ('COUNTRY','NODE')),
  entity_id uuid not null,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('INSERT','UPDATE')),
  previous_hash text,
  event_hash text not null check (event_hash ~ '^[a-f0-9]{64}$'),
  event_payload jsonb not null,
  created_at timestamptz not null
);

create index if not exists registry_nodes_country_status_idx
  on public.registry_nodes(country_id, lifecycle_status, verification_status);
create index if not exists registry_nodes_operator_idx
  on public.registry_nodes(operator_id) where operator_id is not null;
create index if not exists registry_nodes_parent_idx
  on public.registry_nodes(parent_node_id) where parent_node_id is not null;
create index if not exists registry_telemetry_node_observed_idx
  on public.registry_node_telemetry(node_id, observed_at desc);
create index if not exists registry_attestations_node_status_idx
  on public.registry_node_attestations(node_id, status, issued_at desc);
create index if not exists registry_audit_entity_idx
  on public.registry_audit_events(entity_type, entity_id, id desc);

create or replace function public.registry_set_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists registry_countries_set_updated_at on public.registry_countries;
create trigger registry_countries_set_updated_at
before update on public.registry_countries
for each row execute function public.registry_set_updated_at();

drop trigger if exists registry_nodes_set_updated_at on public.registry_nodes;
create trigger registry_nodes_set_updated_at
before update on public.registry_nodes
for each row execute function public.registry_set_updated_at();

-- Detect cycles without recursing indefinitely through malformed existing data.
create or replace function public.registry_prevent_node_cycle()
returns trigger language plpgsql set search_path = ''
as $$
declare
  cycle_found boolean;
begin
  -- Serialize hierarchy mutations so concurrent parent changes cannot form a cycle.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('registry-node-hierarchy', 0)
  );
  if new.parent_node_id is null then return new; end if;

  with recursive ancestors(id, parent_node_id, path) as (
    select n.id, n.parent_node_id, array[n.id]
      from public.registry_nodes n
     where n.id = new.parent_node_id
    union all
    select p.id, p.parent_node_id, a.path || p.id
      from public.registry_nodes p
      join ancestors a on p.id = a.parent_node_id
     where not (p.id = any(a.path))
  )
  select exists(select 1 from ancestors where id = new.id) into cycle_found;

  if cycle_found then
    raise exception 'registry node parent relationship would create a cycle';
  end if;
  return new;
end;
$$;

drop trigger if exists registry_nodes_prevent_cycle on public.registry_nodes;
create trigger registry_nodes_prevent_cycle
before insert or update of parent_node_id on public.registry_nodes
for each row execute function public.registry_prevent_node_cycle();

-- The timestamp included in the digest is also stored in created_at, allowing
-- an independent verifier to recompute each event hash.
create or replace function public.registry_record_audit_event()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  entity_uuid uuid;
  entity_kind text;
  event_action text;
  payload jsonb;
  prior_hash text;
  next_hash text;
  actor uuid;
  event_time timestamptz;
begin
  entity_uuid := (to_jsonb(new)->>'id')::uuid;
  entity_kind := tg_argv[0];
  event_action := tg_op;
  payload := to_jsonb(new);
  actor := auth.uid();
  event_time := coalesce(
    (payload->>'updated_at')::timestamptz,
    (payload->>'created_at')::timestamptz,
    pg_catalog.clock_timestamp()
  );

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(entity_kind || ':' || entity_uuid::text, 0)
  );

  select a.event_hash into prior_hash
    from public.registry_audit_events a
   where a.entity_type = entity_kind and a.entity_id = entity_uuid
   order by a.id desc
   limit 1;

  next_hash := pg_catalog.encode(
    public.digest(
      pg_catalog.convert_to(
        coalesce(prior_hash, '') || chr(10) ||
        entity_kind || chr(10) ||
        entity_uuid::text || chr(10) ||
        event_action || chr(10) ||
        payload::text || chr(10) ||
        pg_catalog.to_char(event_time at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  );

  insert into public.registry_audit_events (
    entity_type, entity_id, actor_id, action, previous_hash,
    event_hash, event_payload, created_at
  ) values (
    entity_kind, entity_uuid, actor, event_action, prior_hash,
    next_hash, payload, event_time
  );

  return new;
end;
$$;

drop trigger if exists registry_countries_audit on public.registry_countries;
create trigger registry_countries_audit
after insert or update on public.registry_countries
for each row execute function public.registry_record_audit_event('COUNTRY');

drop trigger if exists registry_nodes_audit on public.registry_nodes;
create trigger registry_nodes_audit
after insert or update on public.registry_nodes
for each row execute function public.registry_record_audit_event('NODE');

create or replace function public.registry_reject_audit_mutation()
returns trigger language plpgsql set search_path = ''
as $$
begin
  raise exception 'registry audit events are append-only';
end;
$$;

create or replace function public.registry_reject_registry_delete()
returns trigger language plpgsql set search_path = ''
as $$
begin
  raise exception 'registry identities are retired, not deleted';
end;
$$;

drop trigger if exists registry_countries_no_delete on public.registry_countries;
create trigger registry_countries_no_delete
before delete on public.registry_countries
for each row execute function public.registry_reject_registry_delete();

drop trigger if exists registry_nodes_no_delete on public.registry_nodes;
create trigger registry_nodes_no_delete
before delete on public.registry_nodes
for each row execute function public.registry_reject_registry_delete();

drop trigger if exists registry_audit_no_update_delete on public.registry_audit_events;
create trigger registry_audit_no_update_delete
before update or delete on public.registry_audit_events
for each row execute function public.registry_reject_audit_mutation();

drop trigger if exists registry_telemetry_no_update_delete on public.registry_node_telemetry;
create trigger registry_telemetry_no_update_delete
before update or delete on public.registry_node_telemetry
for each row execute function public.registry_reject_audit_mutation();

alter table public.registry_sources enable row level security;
alter table public.registry_countries enable row level security;
alter table public.registry_nodes enable row level security;
alter table public.registry_node_capabilities enable row level security;
alter table public.registry_node_attestations enable row level security;
alter table public.registry_node_telemetry enable row level security;
alter table public.registry_audit_events enable row level security;

revoke all on public.registry_sources, public.registry_countries, public.registry_nodes,
  public.registry_node_capabilities, public.registry_node_attestations,
  public.registry_node_telemetry, public.registry_audit_events
  from anon, authenticated;

grant select on public.registry_countries, public.registry_nodes,
  public.registry_node_capabilities, public.registry_node_telemetry
  to anon, authenticated;

grant all on public.registry_sources, public.registry_countries, public.registry_nodes,
  public.registry_node_capabilities, public.registry_node_attestations,
  public.registry_node_telemetry, public.registry_audit_events
  to service_role;
grant usage, select on sequence public.registry_audit_events_id_seq to service_role;
-- Even the trusted API role cannot rewrite historical telemetry or audit events.
revoke update, delete, truncate on public.registry_node_telemetry,
  public.registry_audit_events from service_role;
grant select on public.registry_audit_events to service_role;
grant insert on public.registry_node_telemetry to service_role;

create policy registry_countries_public_read
  on public.registry_countries for select to anon, authenticated
  using (true);

create policy registry_nodes_public_read
  on public.registry_nodes for select to anon, authenticated
  using (visibility = 'PUBLIC' and lifecycle_status = 'ACTIVE');

create policy registry_nodes_operator_read
  on public.registry_nodes for select to authenticated
  using (operator_id = (select auth.uid()));

create policy registry_capabilities_public_read
  on public.registry_node_capabilities for select to anon, authenticated
  using (verification_status = 'VERIFIED' and exists (
    select 1 from public.registry_nodes n
     where n.id = node_id
       and n.visibility = 'PUBLIC'
       and n.lifecycle_status = 'ACTIVE'
  ));

create policy registry_telemetry_public_read
  on public.registry_node_telemetry for select to anon, authenticated
  using (quality_status in ('LIVE','STALE') and exists (
    select 1 from public.registry_nodes n
     where n.id = node_id
       and n.visibility = 'PUBLIC'
       and n.lifecycle_status = 'ACTIVE'
       and n.verification_status = 'VERIFIED'
  ));

comment on table public.registry_countries is
  'Canonical country and territory records; source provenance is retained separately.';
comment on table public.registry_nodes is
  'Global node identity registry. Registration is distinct from verification and activation.';
comment on table public.registry_node_telemetry is
  'Append-only node metric observations with explicit quality state and provenance.';
comment on table public.registry_audit_events is
  'Append-only, per-entity hash-linked registry audit events; not an external immutable ledger.';

commit;
