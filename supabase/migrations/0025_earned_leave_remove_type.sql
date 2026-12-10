-- Earned leave (days earned per days worked) and removing a leave type (AC-M2-20…22; decision-log #24, #25).

-- ---------------------------------------------------------------------------
-- Earned leave: a leave type with an accrual rule earns accrual_days for every
-- accrual_worked_days days worked in the year, up to yearly_quota (the yearly cap).
-- ---------------------------------------------------------------------------
alter table public.leave_types
  add column accrual_days        numeric(3,1) check (accrual_days is null or (accrual_days > 0 and accrual_days * 2 = floor(accrual_days * 2))),
  add column accrual_worked_days integer check (accrual_worked_days is null or accrual_worked_days between 1 and 365),
  add column archived_at         timestamptz,
  add constraint leave_types_accrual_pair check ((accrual_days is null) = (accrual_worked_days is null));

-- A removed (archived) type keeps its name for history; a new type may reuse the name.
alter table public.leave_types drop constraint leave_types_name_key;
create unique index leave_types_name_live_key on public.leave_types (name) where archived_at is null;

-- Days with completed or corrected attendance in a year. Leave days don't count.
create or replace function public.worked_days(p_employee uuid, p_year integer) returns integer
language sql stable security definer set search_path = public as $$
  select count(distinct a.work_date)::integer
    from attendance_sessions a
   where a.employee_id = p_employee
     and a.work_date between make_date(p_year, 1, 1) and make_date(p_year, 12, 31)
     and a.status in ('closed', 'regularised')
     and a.minutes > 0
$$;
revoke execute on function public.worked_days(uuid, integer) from public, anon, authenticated;

-- Mirrors earnedDays() in src/lib/leave.ts.
create or replace function public.earned_quota(p_worked integer, p_per integer, p_earn numeric, p_cap numeric) returns numeric
language sql immutable set search_path = public as $$
  select least(p_cap, floor(p_worked::numeric / p_per) * p_earn)
$$;

create or replace function public._seed_balances(p_year integer, p_employee uuid default null) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if p_year is null or p_year not between 2000 and 2100 then
    raise exception 'Invalid year %', p_year;
  end if;

  insert into leave_balances (employee_id, leave_type_id, year, entitled)
  select e.id, t.id, p_year,
         case when t.accrual_worked_days is null then prorate_quota(t.yearly_quota, e.joining_date, p_year)
              else earned_quota(worked_days(e.id, p_year), t.accrual_worked_days, t.accrual_days, t.yearly_quota) end
    from employees e
   cross join leave_types t
   where e.active and t.active and t.archived_at is null and e.role <> 'super_admin'
     and (p_employee is null or e.id = p_employee)
  on conflict (employee_id, leave_type_id, year)
  do update set entitled = excluded.entitled
   where leave_balances.entitled is distinct from excluded.entitled;

  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public._seed_balances(integer, uuid) from public, anon, authenticated;

-- Earned balances follow attendance: a finished or corrected day updates that person's balance.
create or replace function public.refresh_earned_after_attendance() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from leave_types where accrual_worked_days is not null and active and archived_at is null) then
    perform _seed_balances(extract(year from new.work_date)::integer, new.employee_id);
  end if;
  return null;
end $$;
revoke execute on function public.refresh_earned_after_attendance() from public, anon, authenticated;

create trigger attendance_sessions_earned_leave
  after insert or update of status, minutes on public.attendance_sessions
  for each row when (new.status in ('closed', 'regularised'))
  execute function public.refresh_earned_after_attendance();

-- Earned leave by default: 1 day per 30 days worked, at most 12 a year (HR can change all three).
do $$
begin
  update public.leave_types set accrual_days = coalesce(accrual_days, 1), accrual_worked_days = coalesce(accrual_worked_days, 30), active = true
   where name::text ilike 'earned%' and archived_at is null;
  if not found then
    insert into public.leave_types (name, yearly_quota, accrual_days, accrual_worked_days) values ('Earned', 12, 1, 30);
  end if;
  perform public._seed_balances(extract(year from public.ist_today())::integer);
end $$;

-- ---------------------------------------------------------------------------
-- Remove a leave type. With no request history it's deleted; otherwise it's archived
-- (hidden everywhere, past requests keep its name) and unused balances go.
-- ---------------------------------------------------------------------------
create or replace function public.remove_leave_type(p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_pending integer;
begin
  if not is_admin() then
    raise exception 'Only HR can remove leave types' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from leave_types where id = p_id and archived_at is null) then
    raise exception 'That leave type no longer exists';
  end if;
  select count(*) into v_pending from requests where leave_type_id = p_id and status = 'pending';
  if v_pending > 0 then
    raise exception 'Decide or cancel the % pending % of this type first', v_pending, case when v_pending = 1 then 'request' else 'requests' end;
  end if;

  if not exists (select 1 from requests where leave_type_id = p_id) then
    delete from leave_types where id = p_id;
    return 'deleted';
  end if;
  update leave_types set archived_at = now(), active = false, updated_at = now() where id = p_id;
  delete from leave_balances where leave_type_id = p_id and used = 0;
  return 'archived';
end $$;
revoke execute on function public.remove_leave_type(uuid) from public, anon;
grant execute on function public.remove_leave_type(uuid) to authenticated;

-- For the Leave page: how many days I've worked this year (drives earned leave).
create or replace function public.my_worked_days(p_year integer) returns integer
language sql stable security definer set search_path = public as $$
  select case when me() is null then 0 else worked_days(me(), p_year) end
$$;
revoke execute on function public.my_worked_days(integer) from public, anon;
grant execute on function public.my_worked_days(integer) to authenticated;
