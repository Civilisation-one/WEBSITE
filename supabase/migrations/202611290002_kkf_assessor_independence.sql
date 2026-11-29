-- KKF-002 admission guard: the subject (or its declared principal) cannot assess itself.
alter table public.kkf_entities
  add column if not exists principal_user_id uuid references auth.users(id);

create or replace function public.kkf_validate_assessment_entity()
returns trigger language plpgsql set search_path = '' as $$
declare cls text; principal uuid;
begin
  select entity_class, principal_user_id
    into cls, principal
    from public.kkf_entities
    where id = new.entity_id;

  if cls is null then
    raise exception 'assessment entity does not exist';
  end if;
  if new.axis = 'KOWALSKI_M' and cls <> 'LIVING_HUMAN' then
    raise exception 'KOWALSKI_M requires LIVING_HUMAN entity';
  end if;
  if new.axis = 'KARDASHEV_K' and cls not in ('NON_LIVING_TECHNOLOGY','NON_LIVING_INFRASTRUCTURE') then
    raise exception 'KARDASHEV_K requires non-living technology or infrastructure';
  end if;
  if new.independent is not true then
    raise exception 'KKF assessments require independent assessment';
  end if;
  if principal is not null and new.assessor_id = principal then
    raise exception 'subject principal cannot assess its own KKF score';
  end if;
  return new;
end $$;

-- Public and authenticated roles remain read-only. Only a trusted server-side
-- admission service may write assessments after checking conflicts and evidence.
revoke insert, update, delete, truncate on public.kkf_entities, public.kkf_assessments,
  public.kkf_measurements, public.kkf_interactions from anon, authenticated;
