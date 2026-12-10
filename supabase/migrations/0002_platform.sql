-- Venxr People — S0 platform: explicit API grants (newer Supabase projects don't
-- grant table access automatically) and a least-privilege baseline.
-- Rule: anon gets no table access at all; authenticated gets row access that RLS
-- then filters; service_role (scripts, server only) gets full access.

-- ---------------------------------------------------------------------------
-- Feature flags: a slice is visible only once its gate passes, and a broken
-- feature can be switched off without a redeploy. Defaults live in
-- src/lib/features.ts; a row here overrides them.
-- ---------------------------------------------------------------------------

create table public.feature_flags (
  key        text primary key,
  enabled    boolean not null default false,
  note       text,
  updated_at timestamptz not null default now()
);

create trigger feature_flags_touch before update on public.feature_flags
  for each row execute function public.touch_updated_at();

-- write_audit() expects an id column; flags are keyed by name, so log them here.
create or replace function public.audit_feature_flag() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (me(), lower(tg_op), 'feature_flags', coalesce(new.key, old.key),
          jsonb_build_object('before', to_jsonb(old), 'after', to_jsonb(new)));
  return coalesce(new, old);
end $$;

create trigger feature_flags_audit after insert or update or delete on public.feature_flags
  for each row execute function public.audit_feature_flag();

alter table public.feature_flags enable row level security;

create policy feature_flags_read on public.feature_flags
  for select to authenticated using (me() is not null);
create policy feature_flags_super_admin_write on public.feature_flags
  for all to authenticated using (is_super_admin()) with check (is_super_admin());

insert into public.feature_flags (key, note) values
  ('attendance',     'S2 check-in / check-out'),
  ('leave',          'S3–S4 leave requests and approvals'),
  ('wfh',            'S5 work from home'),
  ('regularisation', 'S6 regularisation'),
  ('team',           'S7 team views, CSV, leave calendar'),
  ('org',            'S8 org chart'),
  ('policies',       'S9 policy centre');

-- ---------------------------------------------------------------------------
-- API grants. Kept last so they also cover the tables created above.
-- ---------------------------------------------------------------------------

-- Tables that exist now ------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- audit_log is written only by triggers; users may only read it (RLS: admins).
revoke insert, update, delete on public.audit_log from authenticated;

-- Tables created by later migrations get the same baseline -------------------
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke truncate, references, trigger on tables from authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to authenticated, service_role;
