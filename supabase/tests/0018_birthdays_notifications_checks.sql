-- Birthday notifications, payslip published notifications, missed-punch reminders, and cross-question previews. Rolled back.
begin;

do $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  insert into public.employees (id, email, full_name, role, manager_id, date_of_birth) values
    ('00000000-0000-0000-0000-0000000018a1', 'nt-hr@example.test',  'NT HR',  'admin',    null, null),
    ('00000000-0000-0000-0000-0000000018a2', 'nt-mgr@example.test', 'NT Mgr', 'manager',  '00000000-0000-0000-0000-0000000018a1', (v_today - interval '30 years')::date),
    ('00000000-0000-0000-0000-0000000018a3', 'nt-dev@example.test', 'NT Dev', 'employee', '00000000-0000-0000-0000-0000000018a2', '1997-04-15');

  insert into auth.users (id, email)
  select ('00000000-0000-0000-0000-0000000018b' || substr(id::text, 36, 1))::uuid, email
    from public.employees where email like 'nt-%@example.test';

  insert into public.attendance_sessions (employee_id, work_date, mode, check_in_at, status, minutes) values
    ('00000000-0000-0000-0000-0000000018a3', v_today - 1, 'office', (v_today - 1)::timestamp + time '09:30', 'missed_punch', 0);

  insert into public.payslips (employee_id, pay_month, gross_pay, deductions, net_pay, created_by) values
    ('00000000-0000-0000-0000-0000000018a3', to_char(v_today, 'YYYY-MM'), 80000, 3000, 77000, '00000000-0000-0000-0000-0000000018a1');
end $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000018b3","role":"authenticated"}', true);

do $$
begin
  perform public.sync_my_notifications();
  -- Re-running sync_my_notifications should remain idempotent (no duplicate constraint errors or extra rows).
  perform public.sync_my_notifications();

  if (select count(*) from public.my_notifications(50) where kind = 'birthday_today' and actor_id = '00000000-0000-0000-0000-0000000018a2') <> 1 then
    raise exception 'CHECK FAILED: expected exactly 1 birthday_today notification'; end if;

  if (select count(*) from public.my_notifications(50) where kind = 'payslip_published') <> 1 then
    raise exception 'CHECK FAILED: expected 1 payslip_published notification'; end if;

  if (select count(*) from public.my_notifications(50) where kind = 'missed_punch_reminder') <> 1 then
    raise exception 'CHECK FAILED: expected 1 missed_punch_reminder notification'; end if;
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
