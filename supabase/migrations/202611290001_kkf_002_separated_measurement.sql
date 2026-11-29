-- KKF-002: entity identity, assessments and interactions remain separate.
-- No client-facing write policy is granted in this migration. Admission is
-- intentionally server-controlled until independent assessor workflows exist.

create table if not exists public.kkf_entities (
  id uuid primary key default gen_random_uuid(),
  entity_class text not null check (entity_class in (
    'LIVING_HUMAN',
    'LIVING_NON_HUMAN',
    'NON_LIVING_TECHNOLOGY',
    'NON_LIVING_INFRASTRUCTURE',
    'INSTITUTIONAL'
  )),
  display_label text not null check (length(display_label) between 1 and 160),
  created_at timestamptz not null default now()
);

create table if not exists public.kkf_assessments (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid not null references public.kkf_entities(id),
  axis text not null check (axis in ('KOWALSKI_M','KARDASHEV_K')),
  assessment_version text not null,
  period_start timestamptz not null,
  period_end timestamptz not null,
  assessed_at timestamptz not null default now(),
  assessor_id uuid not null references auth.users(id),
  independent boolean not null default false,
  status text not null check (status in ('DRAFT','SUBMITTED','VERIFIED','REJECTED','SUPERSEDED')),
  dataset_hash text not null check (dataset_hash ~ '^sha256:[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  check (period_end >= period_start),
  check (independent = true)
);

create table if not exists public.kkf_measurements (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.kkf_assessments(id),
  parameter_id text not null check (length(parameter_id) between 2 and 80),
  value numeric not null,
  unit text not null check (length(unit) between 1 and 32),
  state_3s smallint check (state_3s in (-1,0,1)),
  evidence_grade text not null check (evidence_grade in ('E0','E1','E2','E3','E4','E5')),
  confidence numeric check (confidence between 0 and 1),
  evidence_refs jsonb not null default '[]'::jsonb,
  measurement_status text not null check (measurement_status in ('ASSESSED','UNKNOWN','UNAVAILABLE','CONFLICT','NOT_APPLICABLE')),
  unique (assessment_id, parameter_id)
);

create table if not exists public.kkf_interactions (
  id uuid primary key default gen_random_uuid(),
  living_entity_id uuid not null references public.kkf_entities(id),
  technology_entity_id uuid not null references public.kkf_entities(id),
  relationship_type text not null check (relationship_type in (
    'CREATES','OPERATES','ASSISTS','DEPENDS_ON','INFLUENCES','GOVERNS','EXPOSES_TO_RISK','FEEDBACK'
  )),
  direction text not null check (direction in ('LIVING_TO_TECH','TECH_TO_LIVING','BIDIRECTIONAL')),
  observed_at timestamptz not null,
  evidence_refs jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  check (living_entity_id <> technology_entity_id)
);

create index if not exists kkf_assessments_entity_time
  on public.kkf_assessments(entity_id, assessed_at desc);
create index if not exists kkf_measurements_assessment
  on public.kkf_measurements(assessment_id);
create index if not exists kkf_interactions_living_time
  on public.kkf_interactions(living_entity_id, observed_at desc);
create index if not exists kkf_interactions_technology_time
  on public.kkf_interactions(technology_entity_id, observed_at desc);

-- Enforce axis/entity separation at database level.
create or replace function public.kkf_validate_assessment_entity()
returns trigger language plpgsql set search_path = '' as $$
declare cls text;
begin
  select entity_class into cls from public.kkf_entities where id = new.entity_id;
  if new.axis = 'KOWALSKI_M' and cls <> 'LIVING_HUMAN' then
    raise exception 'KOWALSKI_M requires LIVING_HUMAN entity';
  end if;
  if new.axis = 'KARDASHEV_K' and cls not in ('NON_LIVING_TECHNOLOGY','NON_LIVING_INFRASTRUCTURE') then
    raise exception 'KARDASHEV_K requires non-living technology or infrastructure';
  end if;
  return new;
end $$;

drop trigger if exists kkf_assessment_entity_guard on public.kkf_assessments;
create trigger kkf_assessment_entity_guard before insert or update on public.kkf_assessments
for each row execute function public.kkf_validate_assessment_entity();

create or replace function public.kkf_validate_interaction_entities()
returns trigger language plpgsql set search_path = '' as $$
declare living_cls text; tech_cls text;
begin
  select entity_class into living_cls from public.kkf_entities where id = new.living_entity_id;
  select entity_class into tech_cls from public.kkf_entities where id = new.technology_entity_id;
  if living_cls not in ('LIVING_HUMAN','LIVING_NON_HUMAN') then
    raise exception 'interaction living endpoint must be a living entity';
  end if;
  if tech_cls not in ('NON_LIVING_TECHNOLOGY','NON_LIVING_INFRASTRUCTURE') then
    raise exception 'interaction technology endpoint must be non-living technology or infrastructure';
  end if;
  return new;
end $$;

drop trigger if exists kkf_interaction_entity_guard on public.kkf_interactions;
create trigger kkf_interaction_entity_guard before insert or update on public.kkf_interactions
for each row execute function public.kkf_validate_interaction_entities();

alter table public.kkf_entities enable row level security;
alter table public.kkf_assessments enable row level security;
alter table public.kkf_measurements enable row level security;
alter table public.kkf_interactions enable row level security;

-- Public read only; no direct client writes. Server-side admission must validate
-- assessor conflicts, provenance, evidence and immutable revision history.
grant select on public.kkf_entities, public.kkf_assessments, public.kkf_measurements, public.kkf_interactions to anon, authenticated;
revoke insert, update, delete, truncate on public.kkf_entities, public.kkf_assessments,
  public.kkf_measurements, public.kkf_interactions from anon, authenticated;

create policy kkf_entities_read on public.kkf_entities for select to anon, authenticated using (true);
create policy kkf_assessments_read on public.kkf_assessments for select to anon, authenticated using (status = 'VERIFIED');
create policy kkf_measurements_read on public.kkf_measurements for select to anon, authenticated
  using (exists (
    select 1 from public.kkf_assessments a
    where a.id = assessment_id and a.status = 'VERIFIED'
  ));
create policy kkf_interactions_read on public.kkf_interactions for select to anon, authenticated using (true);
