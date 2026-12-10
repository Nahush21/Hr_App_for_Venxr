-- Presence dots for everyone (AC-M3-08, AC-M3-09) and badges as appraisal evidence (AC-M4-03, AC-M4-04); decision-log #21, #22.

-- ---------------------------------------------------------------------------
-- Today's presence for everyone: only the status, never times or locations.
-- office  = checked in at the office today (latest session)
-- wfh     = checked in from home, or approved WFH today
-- leave   = approved leave today and not checked in
-- out     = none of the above (not checked in yet, or off)
-- ---------------------------------------------------------------------------
create or replace function public.presence_today()
returns table (employee_id uuid, status text)
language sql stable security definer set search_path = public as $$
  with sessions as (
    select a.employee_id,
           (array_agg(a.mode order by a.check_in_at desc))[1] as last_mode
      from attendance_sessions a
     where a.work_date = ist_today() and a.status in ('open', 'closed', 'regularised')
     group by a.employee_id
  ),
  approved as (
    select r.requester_id as employee_id,
           bool_or(r.kind = 'leave') as on_leave,
           bool_or(r.kind = 'wfh')   as wfh
      from request_days d
      join requests r on r.id = d.request_id
     where d.day = ist_today() and r.status = 'approved' and r.kind in ('leave', 'wfh')
     group by r.requester_id
  )
  select e.id,
         case
           when s.last_mode = 'wfh' then 'wfh'
           when s.last_mode is not null then 'office'
           when coalesce(q.on_leave, false) then 'leave'
           when coalesce(q.wfh, false) then 'wfh'
           else 'out'
         end
    from employees e
    left join sessions s on s.employee_id = e.id
    left join approved q on q.employee_id = e.id
   where me() is not null and e.active and e.role <> 'super_admin'
$$;
revoke execute on function public.presence_today() from public, anon;
grant execute on function public.presence_today() to authenticated;

-- ---------------------------------------------------------------------------
-- One person's badges in a date range (profile: all time; appraisal: the review period).
-- Same columns as badge_feed, so the UI reuses one type.
-- ---------------------------------------------------------------------------
create or replace function public.badges_for(p_employee uuid, p_from date default null, p_to date default null)
returns table (id uuid, badge_name text, icon badge_icon, citation text, created_at timestamptz,
               recipient_id uuid, recipient_name text, recipient_photo text, recipient_designation text,
               awarded_by_name text, nominated_by_name text)
language sql stable set search_path = public as $$
  select a.id, b.name::text, b.icon, a.citation, a.created_at,
         r.id, r.full_name, r.photo_url, r.designation, g.full_name, n.full_name
    from badge_awards a
    join badges b on b.id = a.badge_id
    join employees r on r.id = a.recipient_id
    left join employees g on g.id = a.awarded_by
    left join employees n on n.id = a.nominated_by
   where me() is not null
     and a.recipient_id = p_employee
     and (p_from is null or (a.created_at at time zone 'Asia/Kolkata')::date >= p_from)
     and (p_to is null or (a.created_at at time zone 'Asia/Kolkata')::date <= p_to)
   order by a.created_at desc
$$;
revoke execute on function public.badges_for(uuid, date, date) from public, anon;
grant execute on function public.badges_for(uuid, date, date) to authenticated;

-- Badge counts per person in a period, for the appraisal evidence list (everyone's awards are public in the feed).
create or replace function public.badge_counts(p_from date, p_to date)
returns table (recipient_id uuid, awards integer, last_award timestamptz)
language sql stable set search_path = public as $$
  select a.recipient_id, count(*)::integer, max(a.created_at)
    from badge_awards a
   where me() is not null
     and (a.created_at at time zone 'Asia/Kolkata')::date between p_from and p_to
   group by a.recipient_id
$$;
revoke execute on function public.badge_counts(date, date) from public, anon;
grant execute on function public.badge_counts(date, date) to authenticated;
