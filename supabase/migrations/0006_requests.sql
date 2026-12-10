-- Venxr People — S4: leave requests, approval routing, in-app notifications.
-- AC-M2-03…12. Reconstructed from the database where it was first applied
-- (10 Dec 2026, 16:09 IST); function bodies are copied verbatim.
-- Writes go only through the security-definer RPCs: authenticated users get SELECT
-- (filtered by RLS) and nothing else on these tables.

create type public.request_kind as enum ('leave', 'wfh', 'regularisation');
create type public.request_status as enum ('pending', 'approved', 'rejected', 'cancelled');
create type public.half_day as enum ('first', 'second');

create table public.requests (
  id               uuid primary key default gen_random_uuid(),
  kind             public.request_kind not null,
  requester_id     uuid not null references public.employees (id) on delete cascade,
  status           public.request_status not null default 'pending',
  reason           text not null check (length(trim(reason)) between 1 and 500),
  leave_type_id    uuid references public.leave_types (id),
  start_date       date not null,
  end_date         date not null,
  half             public.half_day,
  days             numeric not null check (days > 0),
  decided_by       uuid references public.employees (id) on delete set null,
  decision_comment text check (decision_comment is null or length(decision_comment) <= 500),
  decided_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint requests_dates_ordered check (end_date >= start_date),
  constraint requests_half_single_day check (half is null or start_date = end_date),
  constraint requests_leave_has_type check ((kind = 'leave') = (leave_type_id is not null)),
  constraint requests_reject_comment check (status <> 'rejected' or coalesce(length(trim(decision_comment)), 0) > 0)
);
create index requests_requester_idx on public.requests (requester_id, created_at desc);
create index requests_pending_idx on public.requests (created_at) where status = 'pending';

-- One row per weekday a request covers: drives overlap checks, balances, WFH unlock and calendars.
create table public.request_days (
  request_id uuid not null references public.requests (id) on delete cascade,
  day        date not null,
  portion    numeric not null check (portion = any (array[0.5, 1])),
  half       public.half_day,
  primary key (request_id, day),
  constraint request_days_half_matches check ((portion = 0.5) = (half is not null))
);
create index request_days_day_idx on public.request_days (day);

create table public.notifications (
  id           uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.employees (id) on delete cascade,
  request_id   uuid references public.requests (id) on delete cascade,
  kind         text not null,
  actor_id     uuid references public.employees (id) on delete set null,
  read_at      timestamptz,
  created_at   timestamptz not null default now(),
  constraint notifications_kind_check check (kind = any (array['request_submitted', 'request_approved', 'request_rejected']))
);
create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
create index notifications_unread_idx on public.notifications (recipient_id) where read_at is null;

create trigger requests_touch before update on public.requests
  for each row execute function public.touch_updated_at();
create trigger requests_audit after insert or update or delete on public.requests
  for each row execute function public.write_audit();

alter table public.requests      enable row level security;
alter table public.request_days  enable row level security;
alter table public.notifications enable row level security;

create policy requests_read on public.requests
  for select to authenticated using (requester_id = me() or is_admin() or is_in_chain(me(), requester_id));
create policy request_days_read on public.request_days
  for select to authenticated using (exists (select 1 from public.requests r where r.id = request_days.request_id));
create policy notifications_read on public.notifications
  for select to authenticated using (recipient_id = me());

revoke all on public.requests, public.request_days, public.notifications from anon;
revoke insert, update, delete, truncate, references, trigger
  on public.requests, public.request_days, public.notifications from authenticated;
grant select on public.requests, public.request_days, public.notifications to authenticated;
grant all on public.requests, public.request_days, public.notifications to service_role;

-- ---------------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.ist_today()
 RETURNS date
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select (now() at time zone 'Asia/Kolkata')::date
$function$;

CREATE OR REPLACE FUNCTION public.format_days(p_days numeric)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select case when p_days = 1 then '1 day' else trim_scale(p_days)::text || ' days' end
$function$;

CREATE OR REPLACE FUNCTION public.request_dates(p_start date, p_end date)
 RETURNS SETOF date
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select d::date
    from generate_series(p_start, p_end, interval '1 day') d
   where extract(isodow from d) < 6
$function$;

CREATE OR REPLACE FUNCTION public.is_on_leave(p_employee uuid, p_day date)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1
      from request_days d
      join requests r on r.id = d.request_id
     where r.requester_id = p_employee
       and r.kind = 'leave'
       and r.status = 'approved'
       and d.day = p_day
       and d.portion = 1
  )
$function$;

CREATE OR REPLACE FUNCTION public._assert_no_overlap(p_requester uuid, p_start date, p_end date, p_half half_day)
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  c record;
begin
  select d.day, r.kind, r.status into c
    from request_days d
    join requests r on r.id = d.request_id
   where r.requester_id = p_requester
     and r.status in ('pending', 'approved')
     and d.day between p_start and p_end
     and not (p_half is not null and d.half is not null and d.half <> p_half)
   order by d.day
   limit 1;
  if found then
    raise exception 'You already have % on % (%). Cancel it first or pick other dates.',
      case c.kind when 'leave' then 'leave' when 'wfh' then 'WFH' else 'a request' end,
      to_char(c.day, 'FMDD Mon'),
      c.status;
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public._notify_approvers(p_request_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_requester uuid;
  v_manager   uuid;
begin
  select r.requester_id, e.manager_id into v_requester, v_manager
    from requests r join employees e on e.id = r.requester_id
   where r.id = p_request_id;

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
       and (
         is_admin()
         or e.manager_id = me()
         or (e.manager_id is not null
             and is_on_leave(e.manager_id, ist_today())
             and is_in_chain(me(), r.requester_id))
       )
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
       and (
         e.manager_id = me()
         or (e.manager_id is not null
             and is_on_leave(e.manager_id, ist_today())
             and is_in_chain(me(), r.requester_id))
         or (e.manager_id is null and is_admin())
       )
      from requests r
      join employees e on e.id = r.requester_id
     where r.id = p_request_id
  ), false)
$function$;

CREATE OR REPLACE FUNCTION public.submit_leave(p_leave_type_id uuid, p_start date, p_end date, p_half half_day, p_reason text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_me      uuid := me();
  v_type    leave_types;
  v_year    integer;
  v_count   integer;
  v_days    numeric;
  v_bal     leave_balances;
  v_pending numeric;
  v_left    numeric;
  v_id      uuid;
begin
  if v_me is null then
    raise exception 'Sign in again to continue.' using errcode = 'insufficient_privilege';
  end if;

  p_reason := nullif(trim(p_reason), '');
  if p_reason is null then raise exception 'Add a short reason for your manager.'; end if;
  if length(p_reason) > 500 then raise exception 'Keep the reason under 500 characters.'; end if;
  if p_start is null or p_end is null then raise exception 'Pick the dates.'; end if;
  if p_end < p_start then raise exception 'The end date is before the start date.'; end if;
  if p_half is not null and p_start <> p_end then raise exception 'A half day must be a single date.'; end if;
  if p_end - p_start > 60 then raise exception 'One request can cover at most 60 days. Split it into two requests.'; end if;
  if p_start < ist_today() - 30 then raise exception 'Leave can be applied at most 30 days back.'; end if;
  if extract(year from p_start) <> extract(year from p_end) then
    raise exception 'Leave can''t cross the year end. Make one request for each year.';
  end if;
  v_year := extract(year from p_start);

  select * into v_type from leave_types where id = p_leave_type_id and active;
  if not found then raise exception 'Pick a leave type.'; end if;

  select count(*) into v_count from request_dates(p_start, p_end);
  if v_count = 0 then raise exception 'These dates are weekends. Nothing to apply for.'; end if;
  v_days := case when p_half is null then v_count else 0.5 end;

  -- The balance row lock serialises this person's submissions, so two quick taps can't
  -- both pass the balance and overlap checks.
  select * into v_bal from leave_balances
   where employee_id = v_me and leave_type_id = v_type.id and year = v_year
   for update;
  if not found then
    raise exception 'You don''t have a % balance for % yet. Ask HR to set it up.', v_type.name, v_year;
  end if;

  perform _assert_no_overlap(v_me, p_start, p_end, p_half);

  -- Pending requests of the same type reserve their days (AC-M2-04).
  select coalesce(sum(days), 0) into v_pending
    from requests
   where requester_id = v_me and kind = 'leave' and status = 'pending'
     and leave_type_id = v_type.id and extract(year from start_date) = v_year;
  v_left := greatest(v_bal.remaining - v_pending, 0);
  if v_days > v_left then
    raise exception 'You have % of % left%.', format_days(v_left), v_type.name,
      case when v_pending > 0 then ' after ' || format_days(v_pending) || ' already pending' else '' end;
  end if;

  insert into requests (kind, requester_id, reason, leave_type_id, start_date, end_date, half, days)
  values ('leave', v_me, p_reason, v_type.id, p_start, p_end, p_half, v_days)
  returning id into v_id;

  insert into request_days (request_id, day, portion, half)
  select v_id, d, case when p_half is null then 1 else 0.5 end, p_half
    from request_dates(p_start, p_end) d;

  perform _notify_approvers(v_id);
  return v_id;
end $function$;

CREATE OR REPLACE FUNCTION public.decide_request(p_request_id uuid, p_approve boolean, p_comment text DEFAULT NULL::text)
 RETURNS request_status
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_me       uuid := me();
  r          requests;
  v_who      text;
  v_bal      leave_balances;
  v_type     text;
  v_status   request_status;
begin
  if v_me is null then
    raise exception 'Sign in again to continue.' using errcode = 'insufficient_privilege';
  end if;
  p_comment := nullif(trim(p_comment), '');
  if p_comment is not null and length(p_comment) > 500 then
    raise exception 'Keep the comment under 500 characters.';
  end if;

  -- Row lock: a second approver waits here, then sees the first decision (no double deduction).
  select * into r from requests where id = p_request_id for update;
  if not found or not (r.requester_id = v_me or is_admin() or is_in_chain(v_me, r.requester_id)) then
    raise exception 'This request doesn''t exist.';
  end if;

  if r.status = 'cancelled' then
    raise exception 'This request was cancelled.';
  elsif r.status <> 'pending' then
    select full_name into v_who from employees where id = r.decided_by;
    raise exception 'Already % by % on %.', r.status, coalesce(v_who, 'someone'),
      to_char(r.decided_at at time zone 'Asia/Kolkata', 'FMDD Mon "at" HH24:MI');
  end if;

  if not can_decide(r.id) then
    raise exception 'You can''t decide this request.' using errcode = 'insufficient_privilege';
  end if;

  if not p_approve and p_comment is null then
    select split_part(full_name, ' ', 1) into v_who from employees where id = r.requester_id;
    raise exception 'Add a comment so % knows why it was rejected.', v_who;
  end if;

  if p_approve and r.kind = 'leave' then
    select * into v_bal from leave_balances
     where employee_id = r.requester_id and leave_type_id = r.leave_type_id
       and year = extract(year from r.start_date)
     for update;
    if not found or v_bal.remaining < r.days then
      select name into v_type from leave_types where id = r.leave_type_id;
      select split_part(full_name, ' ', 1) into v_who from employees where id = r.requester_id;
      raise exception '% has only % of % left, so this can''t be approved. Reject it, or ask HR to check the balance.',
        v_who, format_days(greatest(coalesce(v_bal.remaining, 0), 0)), v_type;
    end if;
    update leave_balances set used = used + r.days where id = v_bal.id;
  end if;

  v_status := case when p_approve then 'approved'::request_status else 'rejected'::request_status end;
  update requests
     set status = v_status, decided_by = v_me, decision_comment = p_comment, decided_at = now()
   where id = r.id;

  insert into notifications (recipient_id, request_id, kind, actor_id)
  values (r.requester_id, r.id, case when p_approve then 'request_approved' else 'request_rejected' end, v_me);
  -- Nobody else needs to act on it any more.
  update notifications set read_at = now()
   where request_id = r.id and kind = 'request_submitted' and read_at is null;

  return v_status;
end $function$;

CREATE OR REPLACE FUNCTION public.cancel_request(p_request_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  r requests;
begin
  select * into r from requests where id = p_request_id for update;
  if not found or r.requester_id is distinct from me() then
    raise exception 'This request doesn''t exist or isn''t yours.';
  end if;
  if r.status = 'approved' then
    raise exception 'Approved requests can''t be cancelled. Ask your manager or HR to change approved leave.';
  elsif r.status <> 'pending' then
    raise exception 'This request is already %.', r.status;
  end if;

  update requests set status = 'cancelled' where id = r.id;
  update notifications set read_at = now()
   where request_id = r.id and kind = 'request_submitted' and read_at is null;
end $function$;

CREATE OR REPLACE FUNCTION public.mark_notifications_read(p_ids uuid[] DEFAULT NULL::uuid[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  n integer;
begin
  update notifications set read_at = now()
   where recipient_id = me() and read_at is null
     and (p_ids is null or id = any (p_ids));
  get diagnostics n = row_count;
  return n;
end $function$;

CREATE OR REPLACE FUNCTION public.my_notifications(p_limit integer DEFAULT 50)
 RETURNS TABLE(id uuid, kind text, read_at timestamp with time zone, created_at timestamp with time zone, request_id uuid, actor_name text, requester_name text, request_kind request_kind, leave_type text, start_date date, end_date date, half half_day)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select n.id, n.kind, n.read_at, n.created_at, n.request_id,
         a.full_name, q.full_name, r.kind, t.name::text, r.start_date, r.end_date, r.half
    from notifications n
    left join employees a on a.id = n.actor_id
    left join requests r on r.id = n.request_id
    left join employees q on q.id = r.requester_id
    left join leave_types t on t.id = r.leave_type_id
   where n.recipient_id = me()
   order by n.created_at desc
   limit least(greatest(p_limit, 1), 200)
$function$;

CREATE OR REPLACE FUNCTION public.pending_approval_count()
 RETURNS integer
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select count(*)::integer from requests r where r.status = 'pending' and is_routed_to_me(r.id)
$function$;

CREATE OR REPLACE FUNCTION public.also_away(p_request_id uuid)
 RETURNS TABLE(requester_name text, kind request_kind, status request_status, start_date date, end_date date, half half_day)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select e2.full_name, r2.kind, r2.status, r2.start_date, r2.end_date, r2.half
    from requests r
    join employees e  on e.id = r.requester_id
    join employees e2 on e2.manager_id = e.manager_id and e2.id <> e.id
    join requests r2  on r2.requester_id = e2.id
   where r.id = p_request_id
     and e.manager_id is not null
     and r2.kind in ('leave', 'wfh')
     and r2.status in ('pending', 'approved')
     and r2.start_date <= r.end_date and r2.end_date >= r.start_date
   order by r2.start_date, e2.full_name
$function$;

CREATE OR REPLACE FUNCTION public.approval_inbox(p_scope text DEFAULT 'mine'::text)
 RETURNS TABLE(id uuid, kind request_kind, requester_id uuid, requester_name text, requester_photo text, leave_type text, start_date date, end_date date, half half_day, days numeric, reason text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select r.id, r.kind, r.requester_id, e.full_name, e.photo_url, t.name::text,
         r.start_date, r.end_date, r.half, r.days, r.reason, r.created_at
    from requests r
    join employees e on e.id = r.requester_id
    left join leave_types t on t.id = r.leave_type_id
   where r.status = 'pending'
     and case when p_scope = 'all' then can_decide(r.id) else is_routed_to_me(r.id) end
   order by r.created_at
$function$;

revoke execute on function public.is_on_leave(p_employee uuid, p_day date) from public, anon;
grant execute on function public.is_on_leave(p_employee uuid, p_day date) to authenticated;
revoke execute on function public._assert_no_overlap(p_requester uuid, p_start date, p_end date, p_half half_day) from public, anon, authenticated;
revoke execute on function public._notify_approvers(p_request_id uuid) from public, anon, authenticated;
revoke execute on function public.can_decide(p_request_id uuid) from public, anon;
grant execute on function public.can_decide(p_request_id uuid) to authenticated;
revoke execute on function public.is_routed_to_me(p_request_id uuid) from public, anon;
grant execute on function public.is_routed_to_me(p_request_id uuid) to authenticated;
revoke execute on function public.submit_leave(p_leave_type_id uuid, p_start date, p_end date, p_half half_day, p_reason text) from public, anon;
grant execute on function public.submit_leave(p_leave_type_id uuid, p_start date, p_end date, p_half half_day, p_reason text) to authenticated;
revoke execute on function public.decide_request(p_request_id uuid, p_approve boolean, p_comment text) from public, anon;
grant execute on function public.decide_request(p_request_id uuid, p_approve boolean, p_comment text) to authenticated;
revoke execute on function public.cancel_request(p_request_id uuid) from public, anon;
grant execute on function public.cancel_request(p_request_id uuid) to authenticated;
revoke execute on function public.mark_notifications_read(p_ids uuid[]) from public, anon;
grant execute on function public.mark_notifications_read(p_ids uuid[]) to authenticated;
revoke execute on function public.my_notifications(p_limit integer) from public, anon;
grant execute on function public.my_notifications(p_limit integer) to authenticated;
revoke execute on function public.pending_approval_count() from public, anon;
grant execute on function public.pending_approval_count() to authenticated;
revoke execute on function public.also_away(p_request_id uuid) from public, anon;
grant execute on function public.also_away(p_request_id uuid) to authenticated;
revoke execute on function public.approval_inbox(p_scope text) from public, anon;
grant execute on function public.approval_inbox(p_scope text) to authenticated;
