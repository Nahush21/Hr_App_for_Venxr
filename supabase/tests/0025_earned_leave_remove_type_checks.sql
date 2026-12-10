-- Earned leave and removing a leave type (AC-M2-20…22). Rolled back.
begin;

insert into public.employees (id, email, full_name, role, manager_id, joining_date) values
  ('00000000-0000-0000-0000-0000000025a1', 'el-hr@example.test',  'EL HR',  'admin',    null, '2020-01-01'),
  ('00000000-0000-0000-0000-0000000025a2', 'el-dev@example.test', 'EL Dev', 'employee', null, '2020-01-01');
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000025b1', 'el-hr@example.test'),
  ('00000000-0000-0000-0000-0000000025b2', 'el-dev@example.test');

-- A test earned type: 1 day per 10 days worked, at most 2 a year; the default Earned type steps aside.
update public.leave_types set active = false where accrual_worked_days is not null;
insert into public.leave_types (id, name, yearly_quota, accrual_days, accrual_worked_days)
values ('00000000-0000-0000-0000-0000000025c1', 'EL Earned', 2, 1, 10);

-- 25 worked days this year (plus a 0-minute day and a missed punch, which don't count).
insert into public.attendance_sessions (employee_id, work_date, mode, check_in_at, check_out_at, status, minutes)
select '00000000-0000-0000-0000-0000000025a2', make_date(extract(year from public.ist_today())::integer, 1, 1) + k, 'office',
       now() - interval '2 hours', now() - interval '1 hour', 'closed', 60
  from generate_series(0, 24) k;
insert into public.attendance_sessions (employee_id, work_date, mode, check_in_at, check_out_at, status, minutes) values
  ('00000000-0000-0000-0000-0000000025a2', make_date(extract(year from public.ist_today())::integer, 3, 1), 'office', now() - interval '2 hours', now() - interval '2 hours', 'closed', 0),
  ('00000000-0000-0000-0000-0000000025a2', make_date(extract(year from public.ist_today())::integer, 3, 2), 'office', now() - interval '2 hours', null, 'missed_punch', 0);

do $$
declare y integer := extract(year from public.ist_today())::integer;
begin
  if public.worked_days('00000000-0000-0000-0000-0000000025a2', y) <> 25 then
    raise exception 'CHECK FAILED: worked days = %', public.worked_days('00000000-0000-0000-0000-0000000025a2', y);
  end if;
  -- The trigger kept the balance current: floor(25 / 10) × 1 = 2 (AC-M2-21).
  if (select entitled from public.leave_balances where employee_id = '00000000-0000-0000-0000-0000000025a2'
        and leave_type_id = '00000000-0000-0000-0000-0000000025c1' and year = y) <> 2 then
    raise exception 'CHECK FAILED: earned balance not 2';
  end if;
  -- Ten more days would earn 3, but the yearly cap is 2.
  if public.earned_quota(35, 10, 1, 2) <> 2 or public.earned_quota(9, 10, 1, 12) <> 0 or public.earned_quota(60, 30, 1.5, 12) <> 3 then
    raise exception 'CHECK FAILED: earned_quota formula';
  end if;
end $$;

-- A type with past requests is archived; one without is deleted; pending requests block removal (AC-M2-20).
insert into public.leave_types (id, name, yearly_quota) values
  ('00000000-0000-0000-0000-0000000025c2', 'EL Used', 5),
  ('00000000-0000-0000-0000-0000000025c3', 'EL Unused', 5);
insert into public.requests (kind, requester_id, status, reason, leave_type_id, start_date, end_date, days, decision_comment)
values ('leave', '00000000-0000-0000-0000-0000000025a2', 'rejected', 'Trip', '00000000-0000-0000-0000-0000000025c2', public.ist_today() + 20, public.ist_today() + 20, 1, 'Busy week');
insert into public.requests (kind, requester_id, status, reason, leave_type_id, start_date, end_date, days)
values ('leave', '00000000-0000-0000-0000-0000000025a2', 'pending', 'Trip', '00000000-0000-0000-0000-0000000025c3', public.ist_today() + 21, public.ist_today() + 21, 1);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000025b2","role":"authenticated"}', true);
do $$
begin
  begin perform public.remove_leave_type('00000000-0000-0000-0000-0000000025c3');
        raise exception 'CHECK FAILED: employee removed a leave type';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000025b1","role":"authenticated"}', true);
do $$
begin
  begin perform public.remove_leave_type('00000000-0000-0000-0000-0000000025c3');
        raise exception 'CHECK FAILED: removed a type with a pending request';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if; end;
  if public.remove_leave_type('00000000-0000-0000-0000-0000000025c2') <> 'archived' then
    raise exception 'CHECK FAILED: used type not archived';
  end if;
end $$;

reset role;
do $$
begin
  if exists (select 1 from public.leave_balances where leave_type_id = '00000000-0000-0000-0000-0000000025c2' and used = 0) then
    raise exception 'CHECK FAILED: unused balances of an archived type remain';
  end if;
  -- The name is free again for a new type.
  insert into public.leave_types (name, yearly_quota) values ('EL Used', 3);
  -- With the pending request gone, a type with no history is deleted outright.
  delete from public.requests where leave_type_id = '00000000-0000-0000-0000-0000000025c3';
end $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000025b1","role":"authenticated"}', true);
do $$
begin
  if public.remove_leave_type('00000000-0000-0000-0000-0000000025c3') <> 'deleted' then
    raise exception 'CHECK FAILED: unused type not deleted';
  end if;
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
