-- Presence dots and badge evidence (AC-M3-08, AC-M4-04). Rolled back.
begin;

insert into public.employees (id, email, full_name, role, manager_id, joining_date) values
  ('00000000-0000-0000-0000-0000000024a1', 'pr-office@example.test', 'PR Office', 'manager',  null, '2020-01-01'),
  ('00000000-0000-0000-0000-0000000024a2', 'pr-home@example.test',   'PR Home',   'employee', null, '2020-01-01'),
  ('00000000-0000-0000-0000-0000000024a3', 'pr-leave@example.test',  'PR Leave',  'employee', null, '2020-01-01'),
  ('00000000-0000-0000-0000-0000000024a4', 'pr-wfh@example.test',    'PR Wfh',    'employee', null, '2020-01-01'),
  ('00000000-0000-0000-0000-0000000024a5', 'pr-out@example.test',    'PR Out',    'employee', null, '2020-01-01');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000024b5', 'pr-out@example.test');

insert into public.attendance_sessions (employee_id, work_date, mode, check_in_at, status) values
  ('00000000-0000-0000-0000-0000000024a1', public.ist_today(), 'office', now() - interval '1 hour', 'open'),
  ('00000000-0000-0000-0000-0000000024a2', public.ist_today(), 'wfh',    now() - interval '1 hour', 'open');
with r as (
  insert into public.requests (kind, requester_id, status, reason, leave_type_id, start_date, end_date, days)
  select 'leave', '00000000-0000-0000-0000-0000000024a3', 'approved', 'Away', id, public.ist_today(), public.ist_today(), 1
    from public.leave_types where active limit 1
  returning id)
insert into public.request_days (request_id, day, portion) select id, public.ist_today(), 1 from r;
with r as (
  insert into public.requests (kind, requester_id, status, reason, start_date, end_date, days)
  values ('wfh', '00000000-0000-0000-0000-0000000024a4', 'approved', 'Home', public.ist_today(), public.ist_today(), 1)
  returning id)
insert into public.request_days (request_id, day, portion) select id, public.ist_today(), 1 from r;

-- A badge for the evidence checks (a direct insert as the owner; the app awards through give_badge).
insert into public.badges (id, name, icon, description) values ('00000000-0000-0000-0000-0000000024c1', 'PR Helper', 'heart', 'Check badge');
insert into public.badge_awards (badge_id, recipient_id, awarded_by, citation, created_at) values
  ('00000000-0000-0000-0000-0000000024c1', '00000000-0000-0000-0000-0000000024a5', '00000000-0000-0000-0000-0000000024a1', 'Helped onboard two people', now()),
  ('00000000-0000-0000-0000-0000000024c1', '00000000-0000-0000-0000-0000000024a5', '00000000-0000-0000-0000-0000000024a1', 'Covered a release last year', now() - interval '400 days');

set local role authenticated;
-- An ordinary employee sees everyone's status (AC-M3-08).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000024b5","role":"authenticated"}', true);
do $$
declare
  got text;
begin
  select string_agg(p.status, ',' order by e.email) into got
    from public.presence_today() p join public.employees e on e.id = p.employee_id
   where e.email like 'pr-%@example.test';
  -- Ordered by email: home, leave, office, out, wfh.
  if got is distinct from 'wfh,leave,office,out,wfh' then
    raise exception 'CHECK FAILED: presence was %', got;
  end if;
  if exists (select 1 from public.presence_today() p join public.employees e on e.id = p.employee_id where e.role = 'super_admin') then
    raise exception 'CHECK FAILED: the super-admin account has a presence dot';
  end if;

  -- Badges as appraisal evidence: only the awards in the period count (AC-M4-04).
  if (select count(*) from public.badges_for('00000000-0000-0000-0000-0000000024a5')) <> 2 then
    raise exception 'CHECK FAILED: profile does not list every badge';
  end if;
  if (select count(*) from public.badges_for('00000000-0000-0000-0000-0000000024a5', public.ist_today() - 30, public.ist_today())) <> 1 then
    raise exception 'CHECK FAILED: period filter wrong';
  end if;
  if (select awards from public.badge_counts(public.ist_today() - 30, public.ist_today())
       where recipient_id = '00000000-0000-0000-0000-0000000024a5') <> 1 then
    raise exception 'CHECK FAILED: badge count wrong';
  end if;
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
