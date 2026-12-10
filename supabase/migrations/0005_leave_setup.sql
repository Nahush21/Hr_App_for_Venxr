-- Venxr People — S3: leave types, yearly balances (prorated for new joiners),
-- and the company-wide monthly WFH limit. AC-M2-01, AC-M2-02, AC-M3-07 (setting).
-- Writes are HR (admin / super-admin) only; the database enforces it, not just the UI.
-- Numbered 0005 per docs/IMPLEMENTATION_MAP.md; 0003/0004 belong to S1/S2 and don't overlap.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.leave_types (
  id           uuid primary key default gen_random_uuid(),
  name         citext not null unique check (length(trim(name::text)) between 1 and 40),
  -- Whole or half days per calendar year.
  yearly_quota numeric(4,1) not null
               check (yearly_quota between 0 and 365 and yearly_quota * 2 = floor(yearly_quota * 2)),
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.leave_balances (
  id            uuid primary key default gen_random_uuid(),
  employee_id   uuid not null references public.employees (id) on delete cascade,
  leave_type_id uuid not null references public.leave_types (id) on delete cascade,
  year          integer not null check (year between 2000 and 2100),
  entitled      numeric(4,1) not null check (entitled >= 0),
  -- Updated by the approval engine in S4, inside the same transaction as the decision.
  used          numeric(4,1) not null default 0 check (used >= 0),
  remaining     numeric(4,1) generated always as (entitled - used) stored,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (employee_id, leave_type_id, year)
);
create index leave_balances_employee_year_idx on public.leave_balances (employee_id, year);

-- Exactly one row (id is always true).
create table public.company_settings (
  id                 boolean primary key default true check (id),
  -- null = no monthly limit (policy not yet confirmed by HR).
  wfh_days_per_month integer check (wfh_days_per_month between 0 and 23),
  updated_at         timestamptz not null default now()
);
insert into public.company_settings default values;

create trigger leave_types_touch before update on public.leave_types
  for each row execute function public.touch_updated_at();
create trigger leave_balances_touch before update on public.leave_balances
  for each row execute function public.touch_updated_at();
create trigger company_settings_touch before update on public.company_settings
  for each row execute function public.touch_updated_at();

create trigger leave_types_audit after insert or update or delete on public.leave_types
  for each row execute function public.write_audit();
create trigger leave_balances_audit after insert or update or delete on public.leave_balances
  for each row execute function public.write_audit();
create trigger company_settings_audit after insert or update or delete on public.company_settings
  for each row execute function public.write_audit();

-- ---------------------------------------------------------------------------
-- Proration (mirrors prorate() in src/lib/leave.ts; unit-tested there)
-- Joined before the year or date unknown → full quota; joined after → 0.
-- Joined during the year → quota × months left / 12, the joining month counting
-- 1 if joined on or before the 15th, else 0.5; rounded down to 0.5 day.
-- ---------------------------------------------------------------------------

create or replace function public.prorate_quota(p_quota numeric, p_joining date, p_year integer)
returns numeric
language sql immutable set search_path = public as $$
  select case
    when p_joining is null or extract(year from p_joining) < p_year then p_quota
    when extract(year from p_joining) > p_year then 0
    else floor(
      p_quota
      * ((12 - extract(month from p_joining)) + case when extract(day from p_joining) <= 15 then 1 else 0.5 end)
      * 2 / 12
    ) / 2
  end
$$;

-- Creates or refreshes every active employee's balance for every active leave type.
-- Safe to re-run: it only changes `entitled`, never `used`. Returns rows written.
create or replace function public.seed_balances(p_year integer) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  -- Scripts and the SQL editor (no signed-in user) may run it; in the app only HR.
  if auth.uid() is not null and not is_admin() then
    raise exception 'Only HR can recalculate leave balances' using errcode = 'insufficient_privilege';
  end if;
  if p_year is null or p_year not between 2000 and 2100 then
    raise exception 'Invalid year %', p_year;
  end if;

  insert into leave_balances (employee_id, leave_type_id, year, entitled)
  select e.id, t.id, p_year, prorate_quota(t.yearly_quota, e.joining_date, p_year)
    from employees e
   cross join leave_types t
   where e.active and t.active
  on conflict (employee_id, leave_type_id, year)
  do update set entitled = excluded.entitled
   where leave_balances.entitled is distinct from excluded.entitled;

  get diagnostics n = row_count;
  return n;
end $$;

revoke execute on function public.seed_balances(integer) from public, anon;
grant execute on function public.seed_balances(integer) to authenticated;
grant execute on function public.prorate_quota(numeric, date, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.leave_types      enable row level security;
alter table public.leave_balances   enable row level security;
alter table public.company_settings enable row level security;

-- Everyone signed in sees the leave types (the apply form lists them).
create policy leave_types_read on public.leave_types
  for select to authenticated using (me() is not null);
create policy leave_types_admin_write on public.leave_types
  for all to authenticated using (is_admin()) with check (is_admin());

-- A balance is visible to its owner, to anyone above them in the reporting line, and to HR.
create policy leave_balances_read on public.leave_balances
  for select to authenticated
  using (employee_id = me() or is_admin() or is_in_chain(me(), employee_id));
create policy leave_balances_admin_write on public.leave_balances
  for all to authenticated using (is_admin()) with check (is_admin());

create policy company_settings_read on public.company_settings
  for select to authenticated using (me() is not null);
create policy company_settings_admin_update on public.company_settings
  for update to authenticated using (is_admin()) with check (is_admin());

-- ---------------------------------------------------------------------------
-- API grants (0002 sets these as defaults too; stated here so this file stands alone)
-- ---------------------------------------------------------------------------

revoke all on public.leave_types, public.leave_balances, public.company_settings from anon;
grant select, insert, update, delete on public.leave_types, public.leave_balances to authenticated;
-- The settings row is never added or removed through the API.
grant select, update on public.company_settings to authenticated;
revoke insert, delete, truncate, references, trigger on public.company_settings from authenticated;
revoke truncate, references, trigger on public.leave_types, public.leave_balances from authenticated;
grant all on public.leave_types, public.leave_balances, public.company_settings to service_role;
