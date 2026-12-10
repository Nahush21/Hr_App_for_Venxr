-- Salary & payslips RLS + IST 25th-5th visibility window checks. Rolled back.
begin;

insert into public.employees (id, email, full_name, role, manager_id) values
  ('00000000-0000-0000-0000-0000000017a1', 'sal-hr@example.test',  'Sal HR',   'admin',    null),
  ('00000000-0000-0000-0000-0000000017a2', 'sal-mgr@example.test', 'Sal Mgr',  'manager',  null),
  ('00000000-0000-0000-0000-0000000017a3', 'sal-dev@example.test', 'Sal Dev',  'employee', '00000000-0000-0000-0000-0000000017a2'),
  ('00000000-0000-0000-0000-0000000017a4', 'sal-ops@example.test', 'Sal Ops',  'employee', '00000000-0000-0000-0000-0000000017a2');

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-0000000017b' || substr(id::text, 36, 1))::uuid, email
  from public.employees where email like 'sal-%@example.test';

insert into public.employee_salaries (employee_id, monthly_ctc, basic_pay, hra, allowances, deductions, updated_by) values
  ('00000000-0000-0000-0000-0000000017a3', 95000, 50000, 25000, 20000, 3800, '00000000-0000-0000-0000-0000000017a1'),
  ('00000000-0000-0000-0000-0000000017a4', 70000, 38000, 19000, 13000, 2500, '00000000-0000-0000-0000-0000000017a1');

insert into public.payslips (employee_id, pay_month, gross_pay, deductions, net_pay, paid_on, notes) values
  ('00000000-0000-0000-0000-0000000017a3', '2026-11', 95000, 3800, 91200, '2026-11-30', 'November payroll'),
  ('00000000-0000-0000-0000-0000000017a4', '2026-11', 70000, 2500, 67500, '2026-11-30', 'November payroll');

set local role authenticated;

-- 1. Verify IST 25th..5th date window function boundary behavior.
do $$
begin
  if public.is_payslip_window_open('2026-11-24T12:00:00+05:30'::timestamptz) then
    raise exception 'CHECK FAILED: day 24 IST should be closed'; end if;
  if not public.is_payslip_window_open('2026-11-25T00:05:00+05:30'::timestamptz) then
    raise exception 'CHECK FAILED: day 25 IST should be open'; end if;
  if not public.is_payslip_window_open('2026-11-30T23:50:00+05:30'::timestamptz) then
    raise exception 'CHECK FAILED: day 30 IST should be open'; end if;
  if not public.is_payslip_window_open('2026-12-01T01:00:00+05:30'::timestamptz) then
    raise exception 'CHECK FAILED: day 1 IST should be open'; end if;
  if not public.is_payslip_window_open('2026-12-05T23:55:00+05:30'::timestamptz) then
    raise exception 'CHECK FAILED: day 5 IST should be open'; end if;
  if public.is_payslip_window_open('2026-12-06T00:05:00+05:30'::timestamptz) then
    raise exception 'CHECK FAILED: day 6 IST should be closed'; end if;
end $$;

-- 2. Employee Dev: never sees Ops salary/payslip; sees own only when IST day in 25..5.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000017b3","role":"authenticated"}', true);
do $$
declare expected int;
begin
  if exists (select 1 from public.employee_salaries where employee_id = '00000000-0000-0000-0000-0000000017a4') then
    raise exception 'CHECK FAILED: employee read peer salary'; end if;
  if exists (select 1 from public.payslips where employee_id = '00000000-0000-0000-0000-0000000017a4') then
    raise exception 'CHECK FAILED: employee read peer payslip'; end if;

  expected := case when public.is_payslip_window_open() then 1 else 0 end;
  if (select count(*) from public.employee_salaries where employee_id = public.me()) <> expected then
    raise exception 'CHECK FAILED: own salary visibility mismatch for window=%', public.is_payslip_window_open(); end if;
  if (select count(*) from public.payslips where employee_id = public.me()) <> expected then
    raise exception 'CHECK FAILED: own payslip visibility mismatch for window=%', public.is_payslip_window_open(); end if;

  begin
    insert into public.employee_salaries (employee_id, monthly_ctc)
    values ('00000000-0000-0000-0000-0000000017a3', 999999);
    raise exception 'CHECK FAILED: employee inserted salary';
  exception when insufficient_privilege then null; end;
end $$;

-- 3. Manager cannot read direct report's salary/payslips either.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000017b2","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.employee_salaries where employee_id = '00000000-0000-0000-0000-0000000017a3') then
    raise exception 'CHECK FAILED: manager read direct report salary'; end if;
  if exists (select 1 from public.payslips where employee_id = '00000000-0000-0000-0000-0000000017a3') then
    raise exception 'CHECK FAILED: manager read direct report payslip'; end if;
end $$;

-- 4. HR (admin) can always read and write any employee salary and payslips regardless of date.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000017b1","role":"authenticated"}', true);
do $$
begin
  if (select count(*) from public.employee_salaries where employee_id in ('00000000-0000-0000-0000-0000000017a3', '00000000-0000-0000-0000-0000000017a4')) <> 2 then
    raise exception 'CHECK FAILED: HR could not read employee salaries'; end if;
  if (select count(*) from public.payslips where employee_id in ('00000000-0000-0000-0000-0000000017a3', '00000000-0000-0000-0000-0000000017a4')) <> 2 then
    raise exception 'CHECK FAILED: HR could not read employee payslips'; end if;

  update public.employee_salaries set monthly_ctc = 98000 where employee_id = '00000000-0000-0000-0000-0000000017a3';
  insert into public.payslips (employee_id, pay_month, gross_pay, deductions, net_pay)
    values ('00000000-0000-0000-0000-0000000017a3', '2026-12', 98000, 3800, 94200);
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
