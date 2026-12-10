-- Cross-cutting check: a manager sees and decides only requests and attendance of
-- people in their own reporting line, never another team's or HR's. HR admins see
-- everyone (access matrix). Re-run after every migration. Rolled back.
begin;

-- Engineering: Eng Head → Eng Lead → Eng Dev.  Product: PM Head → PM.  HR: HR Admin → HR Exec.
insert into public.employees (id, email, full_name, role, department, manager_id) values
  ('00000000-0000-0000-0000-0000000009e1', 'v-enghead@example.test', 'Eng Head', 'manager', 'Product Engineering', null),
  ('00000000-0000-0000-0000-0000000009f1', 'v-pmhead@example.test',  'PM Head',  'manager', 'Product Management',  null),
  ('00000000-0000-0000-0000-0000000009a1', 'v-hradmin@example.test', 'HR Admin', 'admin',   'HR',                  null);
insert into public.employees (id, email, full_name, role, department, manager_id) values
  ('00000000-0000-0000-0000-0000000009e2', 'v-englead@example.test', 'Eng Lead', 'manager',  'Product Engineering', '00000000-0000-0000-0000-0000000009e1'),
  ('00000000-0000-0000-0000-0000000009f2', 'v-pm@example.test',      'PM',       'employee', 'Product Management',  '00000000-0000-0000-0000-0000000009f1'),
  ('00000000-0000-0000-0000-0000000009a2', 'v-hrexec@example.test',  'HR Exec',  'employee', 'HR',                  '00000000-0000-0000-0000-0000000009a1');
insert into public.employees (id, email, full_name, role, department, manager_id) values
  ('00000000-0000-0000-0000-0000000009e3', 'v-engdev@example.test',  'Eng Dev',  'employee', 'Product Engineering', '00000000-0000-0000-0000-0000000009e2');
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-000000009b' || substr(id::text, 35, 2))::uuid, email
  from public.employees where email like 'v-%@example.test';

-- Every employee has a pending WFH request (with its day) and a session today.
with r as (
  insert into public.requests (kind, requester_id, reason, start_date, end_date, days)
  select 'wfh', id, 'Visibility check', public.ist_today() + 30, public.ist_today() + 30, 1
    from public.employees where email like 'v-%@example.test'
  returning id, start_date)
insert into public.request_days (request_id, day, portion) select id, start_date, 1 from r;
insert into public.attendance_sessions (employee_id, work_date, mode, status, check_out_at, minutes)
select id, public.ist_today(), 'office', 'closed', now(), 60 from public.employees where email like 'v-%@example.test';

-- Returns the departments whose requests / sessions / request days the current user can see.
create function pg_temp.seen(p_table text) returns text language plpgsql as $$
declare v text;
begin
  execute format($q$
    select string_agg(distinct e.full_name, ', ' order by e.full_name)
      from %s join public.employees e on e.id = x.%s
     where e.email like 'v-%%@example.test'$q$,
    case p_table when 'request_days' then 'public.request_days d join public.requests x on x.id = d.request_id' else 'public.' || p_table || ' x' end,
    case p_table when 'attendance_sessions' then 'employee_id' else 'requester_id' end)
  into v;
  return coalesce(v, '(nobody)');
end $$;
grant execute on function pg_temp.seen(text) to authenticated;

create function pg_temp.decidable() returns text language sql as $$
  select coalesce(string_agg(e.full_name, ', ' order by e.full_name), '(nobody)')
    from public.requests r join public.employees e on e.id = r.requester_id
   where e.email like 'v-%@example.test' and public.can_decide(r.id)
$$;
grant execute on function pg_temp.decidable() to authenticated;

create function pg_temp.expect(p_who text, p_what text, p_got text, p_want text) returns void language plpgsql as $$
begin
  if p_got is distinct from p_want then
    raise exception 'CHECK FAILED: % sees % of [%], expected [%]', p_who, p_what, p_got, p_want;
  end if;
end $$;
grant execute on function pg_temp.expect(text, text, text, text) to authenticated;

set local role authenticated;

-- Engineering lead: own report only.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000009be2","role":"authenticated"}', true);
select pg_temp.expect('Eng Lead', 'requests',     pg_temp.seen('requests'),            'Eng Dev, Eng Lead');
select pg_temp.expect('Eng Lead', 'request days', pg_temp.seen('request_days'),        'Eng Dev, Eng Lead');
select pg_temp.expect('Eng Lead', 'attendance',   pg_temp.seen('attendance_sessions'), 'Eng Dev, Eng Lead');
select pg_temp.expect('Eng Lead', 'decidable',    pg_temp.decidable(),                 'Eng Dev');

-- Engineering head: the whole engineering line, nobody from Product or HR.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000009be1","role":"authenticated"}', true);
select pg_temp.expect('Eng Head', 'requests',   pg_temp.seen('requests'),            'Eng Dev, Eng Head, Eng Lead');
select pg_temp.expect('Eng Head', 'attendance', pg_temp.seen('attendance_sessions'), 'Eng Dev, Eng Head, Eng Lead');
select pg_temp.expect('Eng Head', 'decidable',  pg_temp.decidable(),                 'Eng Lead');

-- Product head: Product only.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000009bf1","role":"authenticated"}', true);
select pg_temp.expect('PM Head', 'requests',   pg_temp.seen('requests'),            'PM, PM Head');
select pg_temp.expect('PM Head', 'attendance', pg_temp.seen('attendance_sessions'), 'PM, PM Head');
select pg_temp.expect('PM Head', 'decidable',  pg_temp.decidable(),                 'PM');

-- An employee: only themselves.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000009be3","role":"authenticated"}', true);
select pg_temp.expect('Eng Dev', 'requests',   pg_temp.seen('requests'),            'Eng Dev');
select pg_temp.expect('Eng Dev', 'attendance', pg_temp.seen('attendance_sessions'), 'Eng Dev');
select pg_temp.expect('Eng Dev', 'decidable',  pg_temp.decidable(),                 '(nobody)');

-- HR admin: everyone (HR is the company-wide fallback approver), but never their own request.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000009ba1","role":"authenticated"}', true);
select pg_temp.expect('HR Admin', 'requests', pg_temp.seen('requests'), 'Eng Dev, Eng Head, Eng Lead, HR Admin, HR Exec, PM, PM Head');
select pg_temp.expect('HR Admin', 'decidable', pg_temp.decidable(), 'Eng Dev, Eng Head, Eng Lead, HR Exec, PM, PM Head');

do $$ begin raise notice 'ALL CHECKS PASSED'; end $$;
rollback;
