-- Super-admin makes no requests; balances for everyone else (AC-M2-15…17). Rolled back.
begin;

update public.company_settings set wfh_days_per_month = null, regularisations_per_month = null;
-- A weekday a week or so ahead, for WFH and leave.
select set_config('sa.day', (select d::date::text from generate_series(public.ist_today() + 7, public.ist_today() + 13, interval '1 day') d
                              where extract(isodow from d) < 6 limit 1), true);

-- A throwaway super-admin: the real one steps aside (only one active super-admin can exist).
update public.employees set active = false where role = 'super_admin' and active;
insert into public.employees (id, email, full_name, role, manager_id, joining_date) values
  ('00000000-0000-0000-0000-0000000022a1', 'sa-account@example.test', 'SA Account', 'super_admin', null, '2020-01-01'),
  ('00000000-0000-0000-0000-0000000022a2', 'sa-lead@example.test',    'SA Lead',    'manager',     null, '2020-01-01');
insert into public.employees (id, email, full_name, role, manager_id, joining_date) values
  ('00000000-0000-0000-0000-0000000022a3', 'sa-dev@example.test',     'SA Dev',     'employee', '00000000-0000-0000-0000-0000000022a2', '2020-01-01');
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000022b1', 'sa-account@example.test'),
  ('00000000-0000-0000-0000-0000000022b2', 'sa-lead@example.test'),
  ('00000000-0000-0000-0000-0000000022b3', 'sa-dev@example.test');

-- Company defaults exist and are active (HR may change the numbers later).
do $$
begin
  if not exists (select 1 from public.leave_types where name::text ilike 'casual%' and active) then
    raise exception 'CHECK FAILED: no active Casual leave type'; end if;
  if not exists (select 1 from public.leave_types where name::text ilike 'sick%' and active) then
    raise exception 'CHECK FAILED: no active Sick leave type'; end if;
end $$;

set local role authenticated;

-- The super-admin can't make any request (AC-M2-15).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000022b1","role":"authenticated"}', true);
do $$
declare t uuid := (select id from public.leave_types where name::text ilike 'casual%' and active limit 1);
begin
  -- Leave may stop earlier (no balance to apply against); either way nothing is created.
  begin perform public.submit_leave(t, current_setting('sa.day')::date, current_setting('sa.day')::date, null, 'Holiday');
        raise exception 'CHECK FAILED: super-admin applied for leave';
  exception when insufficient_privilege then null;
            when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if; end;
  begin perform public.submit_wfh(current_setting('sa.day')::date, current_setting('sa.day')::date, null, 'Home');
        raise exception 'CHECK FAILED: super-admin requested WFH';
  exception when insufficient_privilege then null; end;
  begin perform public.submit_regularisation(public.ist_today() - 1, '09:00', '18:00', 'Forgot');
        raise exception 'CHECK FAILED: super-admin sent a regularisation';
  exception when insufficient_privilege then null; end;
  if public.ensure_my_balances() <> 0 or exists (select 1 from public.leave_balances where employee_id = '00000000-0000-0000-0000-0000000022a1') then
    raise exception 'CHECK FAILED: super-admin got a leave balance';
  end if;
end $$;

-- An employee gets every active leave type's balance on first visit, at the set quota (AC-M2-16).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000022b3","role":"authenticated"}', true);
do $$
begin
  perform public.ensure_my_balances();
  if exists (select 1 from public.leave_types t
              where t.active and t.accrual_worked_days is null
                and not exists (select 1 from public.leave_balances b
                                 where b.employee_id = '00000000-0000-0000-0000-0000000022a3' and b.leave_type_id = t.id
                                   and b.year = extract(year from public.ist_today()) and b.entitled = t.yearly_quota)) then
    raise exception 'CHECK FAILED: employee is missing a full balance';
  end if;
  perform set_config('sa.req', public.submit_wfh(current_setting('sa.day')::date, current_setting('sa.day')::date, null, 'Plumber visit')::text, true);
end $$;

-- The super-admin still approves (AC-M2-17), and HR's recalculation skips the super-admin.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000022b1","role":"authenticated"}', true);
do $$
begin
  if public.decide_request(current_setting('sa.req')::uuid, true, null) <> 'approved' then
    raise exception 'CHECK FAILED: super-admin could not approve';
  end if;
  perform public.seed_balances(extract(year from public.ist_today())::integer);
  if exists (select 1 from public.leave_balances where employee_id = '00000000-0000-0000-0000-0000000022a1') then
    raise exception 'CHECK FAILED: recalculation gave the super-admin a balance';
  end if;
end $$;

-- Expense claims are refused the same way (trigger on the table).
reset role;
do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'expense_claims_no_super_admin') then
    raise exception 'CHECK FAILED: expense claims are not guarded';
  end if;
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
