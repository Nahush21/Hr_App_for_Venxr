-- Venxr People — HR regularisation (AC-M1-15…17 revised, AC-M1-19…23).
-- Regularisation is now decided by HR only (managers are no longer involved), reaches
-- back 14 days, and is capped per employee per month by an HR setting. HR can also
-- correct any employee's past day directly: the correction is stored as an approved
-- request (created_by = HR) so it shows in the employee's history, and the sessions it
-- replaces are kept in the audit log.

-- null = no cap. 3 a month until HR changes it in Admin → Leave & WFH setup.
alter table public.company_settings
  add column regularisations_per_month integer check (regularisations_per_month between 0 and 31);
update public.company_settings set regularisations_per_month = 3;

-- Who filed the request: null = the requester themself; HR's id for a direct correction.
alter table public.requests
  add column created_by uuid references public.employees (id) on delete set null;

-- The regularisation that produced a session (null for normal check-ins).
alter table public.attendance_sessions
  add column request_id uuid references public.requests (id) on delete set null;

-- Sessions are deleted only when a regularisation replaces a day: log what was there.
create trigger attendance_sessions_audit after delete on public.attendance_sessions
  for each row execute function public.write_audit();

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind = any (array[
  'request_submitted',
  'request_approved',
  'request_rejected',
  'request_question',
  'request_reply',
  'expense_submitted',
  'expense_approved',
  'expense_rejected',
  'expense_paid',
  'badge_awarded',
  'badge_nominated',
  'birthday_today',
  'payslip_published',
  'salary_window_open',
  'missed_punch_reminder',
  'attendance_corrected'
]));

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- How many days back a day can be regularised (employee request or HR correction).
create or replace function public.reg_window_days() returns integer
language sql immutable as $$ select 14 $$;

-- Regularisations the employee filed (pending + approved) for days in the month of p_day.
-- HR's direct corrections don't count toward the employee's cap.
create or replace function public.regularisations_used(p_employee uuid, p_day date) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::integer
    from requests
   where requester_id = p_employee
     and kind = 'regularisation'
     and created_by is null
     and status in ('pending', 'approved')
     and date_trunc('month', start_date) = date_trunc('month', p_day)
$$;

-- Who decides a regularisation: HR (admin). Super-admins only when there is no other HR.
create or replace function public.reg_approver_role(p_requester uuid) returns text
language sql stable security definer set search_path = public as $$
  select case when exists (select 1 from employees h where h.active and h.role = 'admin' and h.id <> p_requester)
              then 'admin' else 'super_admin' end
$$;

-- ---------------------------------------------------------------------------
-- Routing: regularisation goes to HR; leave and WFH keep the manager routing.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public._notify_approvers(p_request_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_requester uuid;
  v_manager   uuid;
  v_kind      request_kind;
begin
  select r.requester_id, e.manager_id, r.kind into v_requester, v_manager, v_kind
    from requests r join employees e on e.id = r.requester_id
   where r.id = p_request_id;

  if v_kind = 'regularisation' then
    insert into notifications (recipient_id, request_id, kind, actor_id)
    select a.id, p_request_id, 'request_submitted', v_requester
      from employees a
     where a.active and a.id <> v_requester and a.role::text = reg_approver_role(v_requester);
    return;
  end if;

  insert into notifications (recipient_id, request_id, kind, actor_id)
  select distinct x.id, p_request_id, 'request_submitted', v_requester
    from (
      select v_manager as id where v_manager is not null
      union
      select m.manager_id from employees m
       where m.id = v_manager and m.manager_id is not null and is_on_leave(v_manager, ist_today())
      union
      select a.id from employees a
       where v_manager is null and a.role in ('admin', 'super_admin') and a.id <> v_requester
    ) x
    join employees e on e.id = x.id and e.active;
end $function$;

CREATE OR REPLACE FUNCTION public.can_decide(p_request_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((
    select r.status = 'pending'
       and me() is not null
       and r.requester_id <> me()
       and case
         when r.kind = 'regularisation' then is_admin()
         else (
           is_admin()
           or e.manager_id = me()
           or (e.manager_id is not null
               and is_on_leave(e.manager_id, ist_today())
               and is_in_chain(me(), r.requester_id))
         )
       end
      from requests r
      join employees e on e.id = r.requester_id
     where r.id = p_request_id
  ), false)
$function$;

CREATE OR REPLACE FUNCTION public.is_routed_to_me(p_request_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((
    select r.status = 'pending'
       and me() is not null
       and r.requester_id <> me()
       and case
         when r.kind = 'regularisation' then is_admin() and my_role()::text = reg_approver_role(r.requester_id)
         else (
           e.manager_id = me()
           or (e.manager_id is not null
               and is_on_leave(e.manager_id, ist_today())
               and is_in_chain(me(), r.requester_id))
           or (e.manager_id is null and is_admin())
         )
       end
      from requests r
      join employees e on e.id = r.requester_id
     where r.id = p_request_id
  ), false)
$function$;

-- ---------------------------------------------------------------------------
-- Employee request: 14 days back, monthly cap, sent to HR.
-- ---------------------------------------------------------------------------

create or replace function public.submit_regularisation(p_date date, p_in time, p_out time, p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_me   uuid := me();
  v_in   timestamptz;
  v_out  timestamptz;
  v_cap  integer;
  v_id   uuid;
begin
  if v_me is null then
    raise exception 'Sign in again to continue.' using errcode = 'insufficient_privilege';
  end if;

  p_reason := nullif(trim(p_reason), '');
  if p_reason is null then raise exception 'Add a short reason, e.g. "Forgot to check out".'; end if;
  if length(p_reason) > 500 then raise exception 'Keep the reason under 500 characters.'; end if;
  if p_date is null or p_in is null or p_out is null then raise exception 'Pick the date and both times.'; end if;
  if p_date >= ist_today() then raise exception 'You can regularise only past days. Today''s attendance is still open.'; end if;
  if p_date < ist_today() - reg_window_days() then
    raise exception 'You can regularise only the last % days. Ask HR to correct older days.', reg_window_days();
  end if;
  if p_out <= p_in then raise exception 'Check-out must be after check-in.'; end if;
  if is_on_leave(v_me, p_date) then raise exception 'You were on approved leave that day.'; end if;

  -- Serialise per person so two quick taps can't create two requests or pass the cap twice.
  perform 1 from employees where id = v_me for update;
  if exists (select 1 from requests where requester_id = v_me and kind = 'regularisation'
               and status = 'pending' and start_date = p_date) then
    raise exception 'You already have a pending regularisation for %.', to_char(p_date, 'FMDD Mon');
  end if;

  select regularisations_per_month into v_cap from company_settings;
  if v_cap is not null and regularisations_used(v_me, p_date) >= v_cap then
    raise exception 'You''ve used all % regularisations for % (pending and approved count). Ask HR if this day still needs fixing.',
      v_cap, to_char(p_date, 'FMMonth');
  end if;

  v_in  := (p_date + p_in) at time zone 'Asia/Kolkata';
  v_out := (p_date + p_out) at time zone 'Asia/Kolkata';

  insert into requests (kind, requester_id, reason, start_date, end_date, days, reg_check_in_at, reg_check_out_at)
  values ('regularisation', v_me, p_reason, p_date, p_date, 1, v_in, v_out)
  returning id into v_id;

  perform _notify_approvers(v_id);
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- HR correction: HR sets a past day's times for any employee except themself.
-- ---------------------------------------------------------------------------

create or replace function public.hr_regularise(p_employee uuid, p_date date, p_in time, p_out time, p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_me    uuid := me();
  v_emp   employees;
  v_first text;
  v_in    timestamptz;
  v_out   timestamptz;
  v_id    uuid;
begin
  if v_me is null then
    raise exception 'Sign in again to continue.' using errcode = 'insufficient_privilege';
  end if;
  if not is_admin() then
    raise exception 'Only HR can correct someone else''s attendance.' using errcode = 'insufficient_privilege';
  end if;
  if p_employee = v_me then
    raise exception 'You can''t correct your own attendance. Send a regularisation request instead.';
  end if;

  p_reason := nullif(trim(p_reason), '');
  if p_reason is null then raise exception 'Add a short reason, e.g. "Badge log shows 09:40".'; end if;
  if length(p_reason) > 500 then raise exception 'Keep the reason under 500 characters.'; end if;
  if p_date is null or p_in is null or p_out is null then raise exception 'Pick the date and both times.'; end if;

  -- Row lock: serialises with the employee's own submit_regularisation().
  select * into v_emp from employees where id = p_employee for update;
  if not found or not v_emp.active then raise exception 'That employee isn''t active.'; end if;
  v_first := split_part(v_emp.full_name, ' ', 1);

  if p_date >= ist_today() then raise exception 'You can correct only past days. Today''s attendance is still open.'; end if;
  if p_date < ist_today() - reg_window_days() then
    raise exception 'You can correct only the last % days.', reg_window_days();
  end if;
  if v_emp.joining_date is not null and p_date < v_emp.joining_date then
    raise exception '% joined on %.', v_first, to_char(v_emp.joining_date, 'FMDD Mon YYYY');
  end if;
  if p_out <= p_in then raise exception 'Check-out must be after check-in.'; end if;
  if is_on_leave(p_employee, p_date) then raise exception '% was on approved leave that day.', v_first; end if;

  -- A pending request for the same day is superseded by this correction.
  with superseded as (
    update requests
       set status = 'cancelled', decided_by = v_me, decided_at = now(),
           decision_comment = 'Replaced by HR''s correction.'
     where requester_id = p_employee and kind = 'regularisation'
       and status = 'pending' and start_date = p_date
    returning id)
  update notifications set read_at = now()
   where request_id in (select id from superseded) and kind = 'request_submitted' and read_at is null;

  v_in  := (p_date + p_in) at time zone 'Asia/Kolkata';
  v_out := (p_date + p_out) at time zone 'Asia/Kolkata';

  -- Inserted already approved: the insert trigger below replaces the day's sessions.
  insert into requests (kind, requester_id, created_by, status, reason, start_date, end_date, days,
                        reg_check_in_at, reg_check_out_at, decided_by, decided_at)
  values ('regularisation', p_employee, v_me, 'approved', p_reason, p_date, p_date, 1,
          v_in, v_out, v_me, now())
  returning id into v_id;

  insert into notifications (recipient_id, request_id, kind, actor_id)
  values (p_employee, v_id, 'attendance_corrected', v_me);
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Applying a regularisation: now links the new session to its request, and also
-- fires for HR corrections, which are inserted already approved.
-- ---------------------------------------------------------------------------

create or replace function public.apply_regularisation() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from attendance_sessions
   where employee_id = new.requester_id and work_date = new.start_date;
  insert into attendance_sessions
    (employee_id, work_date, mode, check_in_at, check_out_at, status, minutes, request_id)
  values
    (new.requester_id, new.start_date,
     case when has_approved_wfh(new.requester_id, new.start_date) then 'wfh'::attendance_mode else 'office'::attendance_mode end,
     new.reg_check_in_at, new.reg_check_out_at, 'regularised',
     floor(extract(epoch from (new.reg_check_out_at - new.reg_check_in_at)) / 60), new.id);
  return new;
end $$;

create trigger requests_apply_regularisation_insert
  after insert on public.requests
  for each row
  when (new.kind = 'regularisation' and new.status = 'approved')
  execute function public.apply_regularisation();

revoke execute on function public.reg_window_days() from public, anon;
grant execute on function public.reg_window_days() to authenticated;
revoke execute on function public.regularisations_used(uuid, date) from public, anon, authenticated;
revoke execute on function public.reg_approver_role(uuid) from public, anon, authenticated;
revoke execute on function public.submit_regularisation(date, time, time, text) from public, anon;
grant execute on function public.submit_regularisation(date, time, time, text) to authenticated;
revoke execute on function public.hr_regularise(uuid, date, time, time, text) from public, anon;
grant execute on function public.hr_regularise(uuid, date, time, time, text) to authenticated;
