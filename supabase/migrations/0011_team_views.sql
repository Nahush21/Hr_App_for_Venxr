-- Venxr People — S7: team views. Who's in today, attendance for any date (and its
-- CSV export), and the team leave calendar. AC-M1-10, AC-M1-11, AC-M3-05, AC-M2-13.
-- Scope: a manager sees their reporting line (direct and indirect reports); HR and the
-- super-admin see everyone. Employees see nobody. The standalone super-admin account
-- is not a person and never appears in the lists.

-- People the caller may see in team views.
create or replace function public.team_scope() returns table (employee_id uuid)
language sql stable security definer set search_path = public as $$
  select e.id
    from employees e
   where e.active
     and e.role <> 'super_admin'
     and e.id <> coalesce(me(), '00000000-0000-0000-0000-000000000000'::uuid)
     and (is_admin() or is_in_chain(me(), e.id))
$$;

-- One row per person in scope for p_date.
-- status: in_office | wfh (checked in that day) | missed_punch | on_leave | not_checked_in
create or replace function public.team_day(p_date date)
returns table (
  employee_id   uuid,
  full_name     text,
  email         text,
  photo_url     text,
  designation   text,
  department    text,
  manager_name  text,
  first_in      timestamptz,
  last_out      timestamptz,
  minutes       integer,
  checked_in    boolean,
  status        text,
  leave_portion numeric,
  wfh_approved  boolean
)
language sql stable security definer set search_path = public as $$
  with people as (
    select e.* from employees e join team_scope() s on s.employee_id = e.id
  ),
  sessions as (
    select a.employee_id,
           min(a.check_in_at) filter (where a.status <> 'missed_punch')                           as first_in,
           max(a.check_out_at)                                                                     as last_out,
           sum(case when a.status in ('closed', 'regularised') then a.minutes
                    when a.status = 'open' then floor(extract(epoch from (now() - a.check_in_at)) / 60)::int
                    else 0 end)::int                                                               as minutes,
           bool_or(a.status = 'open')                                                              as is_open,
           bool_or(a.status in ('open', 'closed', 'regularised'))                                  as present,
           bool_or(a.status = 'missed_punch')                                                      as missed,
           -- Mode of the most recent session that day.
           (array_agg(a.mode order by a.check_in_at desc) filter (where a.status <> 'missed_punch'))[1] as last_mode
      from attendance_sessions a
     where a.work_date = p_date and a.employee_id in (select id from people)
     group by a.employee_id
  ),
  requests_on_day as (
    select r.requester_id as employee_id,
           coalesce(sum(d.portion) filter (where r.kind = 'leave'), 0) as leave_portion,
           bool_or(r.kind = 'wfh')                                    as wfh_approved
      from request_days d
      join requests r on r.id = d.request_id
     where d.day = p_date and r.status = 'approved' and r.kind in ('leave', 'wfh')
       and r.requester_id in (select id from people)
     group by r.requester_id
  )
  select p.id, p.full_name, p.email::text, p.photo_url, p.designation, p.department, m.full_name,
         s.first_in, s.last_out, coalesce(s.minutes, 0), coalesce(s.is_open, false),
         case
           when coalesce(s.present, false) then case when s.last_mode = 'wfh' then 'wfh' else 'in_office' end
           when coalesce(s.missed, false) then 'missed_punch'
           when coalesce(q.leave_portion, 0) >= 1 then 'on_leave'
           else 'not_checked_in'
         end,
         coalesce(q.leave_portion, 0), coalesce(q.wfh_approved, false)
    from people p
    left join employees m on m.id = p.manager_id
    left join sessions s on s.employee_id = p.id
    left join requests_on_day q on q.employee_id = p.id
   order by p.department nulls last, p.full_name
$$;

-- Approved leave and WFH days in the month of p_month, for people in scope.
create or replace function public.team_leave_calendar(p_month date)
returns table (day date, employee_id uuid, full_name text, kind request_kind, portion numeric, half half_day)
language sql stable security definer set search_path = public as $$
  select d.day, e.id, e.full_name, r.kind, d.portion, d.half
    from request_days d
    join requests r on r.id = d.request_id
    join employees e on e.id = r.requester_id
    join team_scope() s on s.employee_id = e.id
   where r.status = 'approved'
     and r.kind in ('leave', 'wfh')
     and d.day >= date_trunc('month', p_month)::date
     and d.day <  (date_trunc('month', p_month) + interval '1 month')::date
   order by d.day, r.kind, e.full_name
$$;

revoke execute on function public.team_scope() from public, anon, authenticated;
revoke execute on function public.team_day(date) from public, anon;
grant execute on function public.team_day(date) to authenticated;
revoke execute on function public.team_leave_calendar(date) from public, anon;
grant execute on function public.team_leave_calendar(date) to authenticated;
