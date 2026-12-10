-- Venxr People: the super-admin is an account, not a person (decision-log #17, AC-M2-15…17).
-- * It approves and rejects requests but never makes one: no leave, WFH, regularisation
--   or expense claim, and it gets no leave balance.
-- * Everyone else gets their leave balance automatically: Casual 12 and Sick 10 a year
--   (HR can change both), prorated for new joiners. The app tops balances up whenever HR
--   changes a leave type or an employee, and when someone opens Leave (new year, new joiner).

-- ---------------------------------------------------------------------------
-- No requests from the super-admin account
-- ---------------------------------------------------------------------------

create or replace function public.refuse_super_admin_request() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_person uuid;
begin
  -- Separate branches: NEW has employee_id on expense_claims and requester_id on requests.
  if tg_table_name = 'expense_claims' then v_person := new.employee_id; else v_person := new.requester_id; end if;
  if exists (select 1 from employees where id = v_person and role = 'super_admin') then
    raise exception 'The super-admin account approves requests but can''t make them.'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;
revoke execute on function public.refuse_super_admin_request() from public, anon, authenticated;

create trigger requests_no_super_admin before insert on public.requests
  for each row execute function public.refuse_super_admin_request();
create trigger expense_claims_no_super_admin before insert on public.expense_claims
  for each row execute function public.refuse_super_admin_request();

-- ---------------------------------------------------------------------------
-- Balances: everyone except the super-admin, automatically
-- ---------------------------------------------------------------------------

-- Creates or refreshes balances for one employee (or all) for every active leave type.
-- Only changes `entitled`, never `used`. Internal: callers decide who may run it.
create or replace function public._seed_balances(p_year integer, p_employee uuid default null) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if p_year is null or p_year not between 2000 and 2100 then
    raise exception 'Invalid year %', p_year;
  end if;

  insert into leave_balances (employee_id, leave_type_id, year, entitled)
  select e.id, t.id, p_year, prorate_quota(t.yearly_quota, e.joining_date, p_year)
    from employees e
   cross join leave_types t
   where e.active and t.active and e.role <> 'super_admin'
     and (p_employee is null or e.id = p_employee)
  on conflict (employee_id, leave_type_id, year)
  do update set entitled = excluded.entitled
   where leave_balances.entitled is distinct from excluded.entitled;

  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public._seed_balances(integer, uuid) from public, anon, authenticated;

create or replace function public.seed_balances(p_year integer) returns integer
language plpgsql security definer set search_path = public as $$
begin
  -- Scripts and the SQL editor (no signed-in user) may run it; in the app only HR.
  if auth.uid() is not null and not is_admin() then
    raise exception 'Only HR can recalculate leave balances' using errcode = 'insufficient_privilege';
  end if;
  return _seed_balances(p_year);
end $$;

-- Called when someone opens Leave: their balance for this year exists and is current.
create or replace function public.ensure_my_balances() returns integer
language sql security definer set search_path = public as $$
  select case when me() is null then 0 else _seed_balances(extract(year from ist_today())::integer, me()) end
$$;
revoke execute on function public.ensure_my_balances() from public, anon;
grant execute on function public.ensure_my_balances() to authenticated;

-- The super-admin's unused balances go; any with days used stay as history.
delete from public.leave_balances b
 using public.employees e
 where e.id = b.employee_id and e.role = 'super_admin' and b.used = 0;

-- ---------------------------------------------------------------------------
-- Company defaults: Casual 12, Sick 10 a year (HR changes them in Leave & WFH setup)
-- ---------------------------------------------------------------------------

do $$
begin
  update public.leave_types set yearly_quota = 12, active = true where name::text ilike 'casual%';
  if not found then insert into public.leave_types (name, yearly_quota) values ('Casual', 12); end if;
  update public.leave_types set yearly_quota = 10, active = true where name::text ilike 'sick%';
  if not found then insert into public.leave_types (name, yearly_quota) values ('Sick', 10); end if;
  perform public._seed_balances(extract(year from public.ist_today())::integer);
end $$;
