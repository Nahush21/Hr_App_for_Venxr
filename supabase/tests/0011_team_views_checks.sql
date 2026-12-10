-- S7 checks: team_day statuses and scope, leave calendar scope (AC-M1-10, 11, M3-05, M2-13). Rolled back.
begin;

-- Engineering: Head → Lead → five devs. Product: PM Head → PM. HR admin.
insert into public.employees (id, email, full_name, role, department, manager_id) values
  ('00000000-0000-0000-0000-0000000007e1', 's7-head@example.test',   'S7 Head',   'manager', 'Eng', null),
  ('00000000-0000-0000-0000-0000000007f1', 's7-pmhead@example.test', 'S7 PMHead', 'manager', 'PM',  null),
  ('00000000-0000-0000-0000-0000000007a1', 's7-hr@example.test',     'S7 HR',     'admin',   'HR',  null);
insert into public.employees (id, email, full_name, role, department, manager_id) values
  ('00000000-0000-0000-0000-0000000007e2', 's7-lead@example.test', 'S7 Lead', 'manager',  'Eng', '00000000-0000-0000-0000-0000000007e1'),
  ('00000000-0000-0000-0000-0000000007f2', 's7-pm@example.test',   'S7 PM',   'employee', 'PM',  '00000000-0000-0000-0000-0000000007f1');
insert into public.employees (id, email, full_name, role, department, manager_id) values
  ('00000000-0000-0000-0000-0000000007d1', 's7-in@example.test',     'S7 In',     'employee', 'Eng', '00000000-0000-0000-0000-0000000007e2'),
  ('00000000-0000-0000-0000-0000000007d2', 's7-wfh@example.test',    'S7 Wfh',    'employee', 'Eng', '00000000-0000-0000-0000-0000000007e2'),
  ('00000000-0000-0000-0000-0000000007d3', 's7-missed@example.test', 'S7 Missed', 'employee', 'Eng', '00000000-0000-0000-0000-0000000007e2'),
  ('00000000-0000-0000-0000-0000000007d4', 's7-leave@example.test',  'S7 Leave',  'employee', 'Eng', '00000000-0000-0000-0000-0000000007e2'),
  ('00000000-0000-0000-0000-0000000007d5', 's7-absent@example.test', 'S7 Absent', 'employee', 'Eng', '00000000-0000-0000-0000-0000000007e2');
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-000000007b' || substr(id::text, 35, 2))::uuid, email
  from public.employees where email like 's7-%@example.test';
insert into public.leave_types (id, name, yearly_quota) values ('00000000-0000-0000-0000-0000000007c1', 'S7 Casual', 10);

-- The day being viewed: a fixed past date, so "open" sessions don't depend on the clock.
create function pg_temp.d() returns date language sql stable as $$ select public.ist_today() - 3 $$;
grant execute on function pg_temp.d() to authenticated;

insert into public.attendance_sessions (employee_id, work_date, mode, check_in_at, check_out_at, status, minutes) values
  ('00000000-0000-0000-0000-0000000007d1', pg_temp.d(), 'office', now() - interval '80 hours', now() - interval '79 hours', 'closed', 60),
  ('00000000-0000-0000-0000-0000000007d1', pg_temp.d(), 'office', now() - interval '78 hours', now() - interval '76 hours', 'closed', 120),
  ('00000000-0000-0000-0000-0000000007d2', pg_temp.d(), 'wfh',    now() - interval '80 hours', now() - interval '72 hours', 'closed', 480),
  ('00000000-0000-0000-0000-0000000007d3', pg_temp.d(), 'office', now() - interval '80 hours', null, 'missed_punch', 0),
  ('00000000-0000-0000-0000-0000000007f2', pg_temp.d(), 'office', now() - interval '80 hours', now() - interval '75 hours', 'closed', 300);
with r as (
  insert into public.requests (kind, requester_id, status, reason, leave_type_id, start_date, end_date, days)
  values ('leave', '00000000-0000-0000-0000-0000000007d4', 'approved', 'Away', '00000000-0000-0000-0000-0000000007c1', pg_temp.d(), pg_temp.d(), 1)
  returning id)
insert into public.request_days (request_id, day, portion) select id, pg_temp.d(), 1 from r;

create function pg_temp.summary() returns text language sql as $$
  select coalesce(string_agg(full_name || '=' || status || ':' || minutes, ', ' order by full_name), '(nobody)')
    from public.team_day(pg_temp.d()) where email like 's7-%@example.test'
$$;
grant execute on function pg_temp.summary() to authenticated;
create function pg_temp.expect(p_who text, p_got text, p_want text) returns void language plpgsql as $$
begin
  if p_got is distinct from p_want then raise exception 'CHECK FAILED: % saw [%], expected [%]', p_who, p_got, p_want; end if;
end $$;
grant execute on function pg_temp.expect(text, text, text) to authenticated;

set local role authenticated;

-- The lead: exactly their five reports, with the right status and minutes (2 sessions add up).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000007be2","role":"authenticated"}', true);
select pg_temp.expect('Lead', pg_temp.summary(),
  'S7 Absent=not_checked_in:0, S7 In=in_office:180, S7 Leave=on_leave:0, S7 Missed=missed_punch:0, S7 Wfh=wfh:480');
do $$
begin
  if (select count(*) from public.team_leave_calendar(pg_temp.d()) where full_name = 'S7 Leave' and day = pg_temp.d()) <> 1 then
    raise exception 'CHECK FAILED: leave missing from the lead''s calendar';
  end if;
  if (select first_in from public.team_day(pg_temp.d()) where full_name = 'S7 In') > now() - interval '79 hours' then
    raise exception 'CHECK FAILED: first_in is not the earliest check-in';
  end if;
end $$;

-- The head: the lead plus the five devs, still no Product.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000007be1","role":"authenticated"}', true);
select pg_temp.expect('Head', (select string_agg(full_name, ', ' order by full_name) from public.team_day(pg_temp.d()) where email like 's7-%@example.test'),
  'S7 Absent, S7 In, S7 Lead, S7 Leave, S7 Missed, S7 Wfh');

-- Product head: only their PM; Engineering's leave isn't on their calendar.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000007bf1","role":"authenticated"}', true);
select pg_temp.expect('PM Head', pg_temp.summary(), 'S7 PM=in_office:300');
do $$
begin
  if exists (select 1 from public.team_leave_calendar(pg_temp.d()) where full_name like 'S7 %' and full_name <> 'S7 PM') then
    raise exception 'CHECK FAILED: PM head sees another team''s leave';
  end if;
end $$;

-- An employee: nobody. The scope helper itself is not callable.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000007bd1","role":"authenticated"}', true);
select pg_temp.expect('Employee', pg_temp.summary(), '(nobody)');
do $$
begin
  begin
    perform * from public.team_scope();
    raise exception 'CHECK FAILED: team_scope callable directly';
  exception when insufficient_privilege then null;
  end;
end $$;

-- HR: everyone in the test org except themselves.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000007ba1","role":"authenticated"}', true);
select pg_temp.expect('HR', (select count(*)::text from public.team_day(pg_temp.d()) where email like 's7-%@example.test'), '9');

do $$ begin raise notice 'ALL CHECKS PASSED'; end $$;
rollback;
