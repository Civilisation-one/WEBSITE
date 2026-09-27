-- VIREÁX: opt-in observations, immutable briefs and one human decision per brief.
create table if not exists public.vireax_observations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id),
  sector text not null check (sector in ('water','food','energy','education','environment')),
  metric text not null check (length(metric) between 2 and 80),
  value double precision not null check (value between -1e12 and 1e12),
  unit text not null check (length(unit) between 1 and 24),
  observed_at timestamptz not null,
  source_url text check (source_url is null or (length(source_url) <= 400 and source_url like 'https://%')),
  visibility text not null default 'private' check (visibility in ('private','collective')),
  created_at timestamptz not null default now()
);
create index if not exists vireax_observations_recent on public.vireax_observations (created_at desc);

create table if not exists public.vireax_briefs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id),
  observation_ids uuid[] not null check (array_length(observation_ids,1) between 2 and 8),
  summary text not null check (length(summary) <= 2000),
  recommendation text not null check (length(recommendation) <= 1500),
  caveat text not null check (length(caveat) <= 1000),
  evidence_hash text not null check (evidence_hash ~ '^sha256:[a-f0-9]{64}$'),
  created_at timestamptz not null default now()
);
create index if not exists vireax_briefs_owner_recent on public.vireax_briefs (owner_id,created_at desc);

create table if not exists public.vireax_decisions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id),
  brief_id uuid not null unique references public.vireax_briefs(id),
  decision text not null check (decision in ('approved_for_review','rejected')),
  rationale text not null check (length(rationale) between 10 and 500),
  decided_at timestamptz not null default now()
);

alter table public.vireax_observations enable row level security;
alter table public.vireax_briefs enable row level security;
alter table public.vireax_decisions enable row level security;
revoke all on public.vireax_observations, public.vireax_briefs, public.vireax_decisions from anon, authenticated;
grant select, insert on public.vireax_observations, public.vireax_briefs, public.vireax_decisions to authenticated;
grant delete on public.vireax_observations to authenticated;

create policy vireax_observations_read on public.vireax_observations for select to authenticated
  using (owner_id = (select auth.uid()) or visibility = 'collective');
create policy vireax_observations_insert on public.vireax_observations for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy vireax_observations_delete on public.vireax_observations for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy vireax_briefs_read on public.vireax_briefs for select to authenticated
  using (owner_id = (select auth.uid()));
create policy vireax_briefs_insert on public.vireax_briefs for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy vireax_decisions_read on public.vireax_decisions for select to authenticated
  using (owner_id = (select auth.uid()));
create policy vireax_decisions_insert on public.vireax_decisions for insert to authenticated
  with check (owner_id = (select auth.uid()) and exists (
    select 1 from public.vireax_briefs b where b.id = brief_id and b.owner_id = (select auth.uid())
  ));

-- Server-side fields must come from the database. This trigger also prevents
-- arbitrary clients using the anon key from forging timestamps.
create or replace function public.vireax_stamp_insert()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'vireax_decisions' then
    new.decided_at := now();
  else
    new.created_at := now();
  end if;
  return new;
end $$;
create trigger vireax_observations_stamp before insert on public.vireax_observations
  for each row execute function public.vireax_stamp_insert();
create trigger vireax_briefs_stamp before insert on public.vireax_briefs
  for each row execute function public.vireax_stamp_insert();
create trigger vireax_decisions_stamp before insert on public.vireax_decisions
  for each row execute function public.vireax_stamp_insert();
