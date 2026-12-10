-- Venxr People — S1: office geofences and location consent (AC-M1-04, AC-M1-13).
-- Offices table and its RLS (super-admin write, everyone read) exist since 0001.

alter table public.offices
  add constraint offices_name_not_blank check (length(trim(name)) > 0);

-- Consent is personal: these RPCs act only on the caller's own row, so no one
-- can give or withdraw consent for someone else. Changes land in audit_log.
create or replace function public.give_location_consent() returns timestamptz
language plpgsql security definer set search_path = public as $$
declare
  v_at timestamptz;
begin
  if me() is null then
    raise exception 'Not signed in as an active employee';
  end if;
  update employees
     set location_consent_at = coalesce(location_consent_at, now())
   where id = me()
  returning location_consent_at into v_at;
  return v_at;
end $$;

create or replace function public.withdraw_location_consent() returns void
language plpgsql security definer set search_path = public as $$
begin
  if me() is null then
    raise exception 'Not signed in as an active employee';
  end if;
  update employees set location_consent_at = null where id = me();
end $$;

revoke execute on function public.give_location_consent() from public, anon;
revoke execute on function public.withdraw_location_consent() from public, anon;
grant execute on function public.give_location_consent() to authenticated;
grant execute on function public.withdraw_location_consent() to authenticated;
