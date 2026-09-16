create extension if not exists pgcrypto;

create table if not exists public.qid_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  qid text not null unique default (
    'QID-C1-' || upper(replace(gen_random_uuid()::text, '-', ''))
  ),
  created_at timestamptz not null default now(),
  constraint qid_format check (qid ~ '^QID-C1-[0-9A-F]{32}$')
);

alter table public.qid_profiles enable row level security;

create policy "members can read own QID"
  on public.qid_profiles for select
  to authenticated
  using (auth.uid() = user_id);

create policy "members can create own QID"
  on public.qid_profiles for insert
  to authenticated
  with check (auth.uid() = user_id);

create or replace function public.reject_qid_identity_change()
returns trigger language plpgsql as $$
begin
  if new.user_id is distinct from old.user_id or new.qid is distinct from old.qid then
    raise exception 'QID identity fields are immutable';
  end if;
  return new;
end;
$$;

drop trigger if exists qid_identity_immutable on public.qid_profiles;
create trigger qid_identity_immutable
before update on public.qid_profiles
for each row execute function public.reject_qid_identity_change();

revoke update, delete on public.qid_profiles from authenticated, anon;
