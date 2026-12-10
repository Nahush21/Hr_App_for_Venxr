-- S3 leave setup checks (AC-M2-01, AC-M2-02, M3-07 setting). Rolled back; success = "ALL CHECKS PASSED".
begin;

-- Throwaway org for 2026: HR admin, a lead with two reports who joined mid-year,
-- and an unrelated employee who joined in an earlier year.
insert into public.employees (id, email, full_name, role, joining_date) values
  ('00000000-0000-0000-0000-0000000005a1', 'leave-hr@example.test',    'Leave HR',    'admin',    '2024-01-01'),
  ('00000000-0000-0000-0000-0000000005a2', 'leave-lead@example.test',  'Leave Lead',  'manager',  '2025-06-01'),
  ('00000000-0000-0000-0000-0000000005a3', 'leave-dev@example.test',   'Leave Dev',   'employee', '2026-07-10'),
  ('00000000-0000-0000-0000-0000000005a4', 'leave-dev2@example.test',  'Leave Dev2',  'employee', '2026-07-20'),
  ('00000000-0000-0000-0000-0000000005a5', 'leave-other@example.test', 'Leave Other', 'employee', '2025-03-01');
update public.employees set manager_id = '00000000-0000-0000-0000-0000000005a2'
 where id in ('00000000-0000-0000-0000-0000000005a3', '00000000-0000-0000-0000-0000000005a4');
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000005b1', 'leave-hr@example.test'),
  ('00000000-0000-0000-0000-0000000005b2', 'leave-lead@example.test'),
  ('00000000-0000-0000-0000-0000000005b3', 'leave-dev@example.test'),
  ('00000000-0000-0000-0000-0000000005b5', 'leave-other@example.test');

-- SQL proration matches the unit-test examples in src/lib/leave.test.ts.
do $$
begin
  if public.prorate_quota(12, '2026-07-10', 2026) <> 6   then raise exception 'CHECK FAILED: prorate 10 Jul'; end if;
  if public.prorate_quota(12, '2026-07-20', 2026) <> 5.5 then raise exception 'CHECK FAILED: prorate 20 Jul'; end if;
  if public.prorate_quota(12, '2026-07-15', 2026) <> 6   then raise exception 'CHECK FAILED: prorate 15th'; end if;
  if public.prorate_quota(12, '2026-07-16', 2026) <> 5.5 then raise exception 'CHECK FAILED: prorate 16th'; end if;
  if public.prorate_quota(12, '2026-01-01', 2026) <> 12  then raise exception 'CHECK FAILED: prorate 1 Jan'; end if;
  if public.prorate_quota(12, '2024-03-20', 2026) <> 12  then raise exception 'CHECK FAILED: prorate earlier year'; end if;
  if public.prorate_quota(12, '2026-12-20', 2026) <> 0.5 then raise exception 'CHECK FAILED: prorate 20 Dec'; end if;
  if public.prorate_quota(12, '2027-01-05', 2026) <> 0   then raise exception 'CHECK FAILED: prorate next year'; end if;
  if public.prorate_quota(12, null, 2026) <> 12          then raise exception 'CHECK FAILED: prorate unknown date'; end if;
  if public.prorate_quota(15, '2026-04-01', 2026) <> 11  then raise exception 'CHECK FAILED: prorate rounds down'; end if;
end $$;

set local role authenticated;

-- Employee: can read types and settings, can't change anything or recalculate.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005b3","role":"authenticated"}', true);
do $$
declare n int;
begin
  begin
    insert into public.leave_types (name, yearly_quota) values ('S3 Sneaky', 99);
    raise exception 'CHECK FAILED: employee created a leave type';
  exception when insufficient_privilege then null;
  end;
  update public.company_settings set wfh_days_per_month = 23;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'CHECK FAILED: employee changed the WFH limit'; end if;
  begin
    perform public.seed_balances(2026);
    raise exception 'CHECK FAILED: employee recalculated balances';
  exception when insufficient_privilege then null;
  end;
  select count(*) into n from public.company_settings;
  if n <> 1 then raise exception 'CHECK FAILED: employee should read the settings row (saw %)', n; end if;
end $$;

-- HR admin: sets up types, the WFH limit, and seeds balances.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005b1","role":"authenticated"}', true);
do $$
declare n int;
begin
  insert into public.leave_types (name, yearly_quota) values ('S3 Check Casual', 12);
  begin
    insert into public.leave_types (name, yearly_quota) values ('S3 Check Odd', 7.3);
    raise exception 'CHECK FAILED: quota that is not a whole or half day was accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.leave_types (name, yearly_quota) values ('s3 check casual', 5);
    raise exception 'CHECK FAILED: duplicate leave type name (different case) was accepted';
  exception when unique_violation then null;
  end;
  begin
    update public.company_settings set wfh_days_per_month = 30;
    raise exception 'CHECK FAILED: WFH limit above 23 was accepted';
  exception when check_violation then null;
  end;
  update public.company_settings set wfh_days_per_month = 4;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'CHECK FAILED: admin could not set the WFH limit'; end if;
  begin
    insert into public.company_settings (id) values (true);
    raise exception 'CHECK FAILED: a second settings row was added';
  exception when insufficient_privilege or unique_violation then null;
  end;

  perform public.seed_balances(2026);
end $$;

-- Check the seeded numbers as the database owner (no RLS in the way).
reset role;
do $$
declare t uuid;
begin
  select id into t from public.leave_types where name = 'S3 Check Casual';
  if (select entitled from public.leave_balances where employee_id = '00000000-0000-0000-0000-0000000005a3' and leave_type_id = t and year = 2026) <> 6
    then raise exception 'CHECK FAILED: dev (joined 10 Jul) should get 6'; end if;
  if (select entitled from public.leave_balances where employee_id = '00000000-0000-0000-0000-0000000005a4' and leave_type_id = t and year = 2026) <> 5.5
    then raise exception 'CHECK FAILED: dev2 (joined 20 Jul) should get 5.5'; end if;
  if (select entitled from public.leave_balances where employee_id = '00000000-0000-0000-0000-0000000005a5' and leave_type_id = t and year = 2026) <> 12
    then raise exception 'CHECK FAILED: other (joined 2025) should get 12'; end if;
end $$;

-- Re-running keeps `used` and refreshes `entitled` after a quota change.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005b1","role":"authenticated"}', true);
do $$
declare t uuid; b record;
begin
  select id into t from public.leave_types where name = 'S3 Check Casual';
  update public.leave_balances set used = 2
   where employee_id = '00000000-0000-0000-0000-0000000005a3' and leave_type_id = t and year = 2026;
  update public.leave_types set yearly_quota = 24 where id = t;
  perform public.seed_balances(2026);
  select entitled, used, remaining into b from public.leave_balances
   where employee_id = '00000000-0000-0000-0000-0000000005a3' and leave_type_id = t and year = 2026;
  if b.entitled <> 12 or b.used <> 2 or b.remaining <> 10 then
    raise exception 'CHECK FAILED: re-seed should give entitled 12, used 2, remaining 10 (got %, %, %)', b.entitled, b.used, b.remaining;
  end if;
end $$;

-- Employee sees only their own balances and can't edit them.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005b3","role":"authenticated"}', true);
do $$
declare n int;
begin
  select count(*) into n from public.leave_balances where employee_id = '00000000-0000-0000-0000-0000000005a3';
  if n = 0 then raise exception 'CHECK FAILED: employee cannot see their own balance'; end if;
  select count(*) into n from public.leave_balances where employee_id <> '00000000-0000-0000-0000-0000000005a3';
  if n <> 0 then raise exception 'CHECK FAILED: employee can see % balances of other people', n; end if;
  update public.leave_balances set used = 0 where employee_id = '00000000-0000-0000-0000-0000000005a3';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'CHECK FAILED: employee edited their own balance'; end if;
end $$;

-- Manager sees their reports' balances but not someone outside their chain.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005b2","role":"authenticated"}', true);
do $$
declare n int;
begin
  select count(*) into n from public.leave_balances where employee_id = '00000000-0000-0000-0000-0000000005a4';
  if n = 0 then raise exception 'CHECK FAILED: manager cannot see a report''s balance'; end if;
  select count(*) into n from public.leave_balances where employee_id = '00000000-0000-0000-0000-0000000005a5';
  if n <> 0 then raise exception 'CHECK FAILED: manager can see a non-report''s balance'; end if;
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
