-- Appraisal cycles (M8, half-yearly on India's financial year), 1:1 meetings, notifications
-- that reach only the people they're for, and pop-up (Web Push) delivery.
-- AC-M8-01…05, AC-M3-10…12, AC-M2-23…25; decision-log #27…#30.

-- ---------------------------------------------------------------------------
-- Appraisal cycles. FY 2026-27 starts 1 Apr 2026: H1 = Apr–Sep, H2 = Oct–Mar.
-- HR schedules the review window (a week to a month); everyone sees the cycle and its
-- dates. Reviews are private: the employee and the managers above them.
-- ---------------------------------------------------------------------------
create table public.appraisal_cycles (
  id          uuid primary key default gen_random_uuid(),
  fy_start    integer not null check (fy_start between 2000 and 2100),
  half        text not null check (half in ('H1', 'H2')),
  review_from date not null,
  review_to   date not null,
  note        text check (note is null or length(note) <= 300),
  status      text not null default 'scheduled' check (status in ('scheduled', 'closed')),
  created_by  uuid references public.employees (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  closed_at   timestamptz,
  unique (fy_start, half),
  constraint appraisal_cycles_window check (review_to >= review_from and review_to - review_from <= 30)
);

create table public.appraisals (
  id                   uuid primary key default gen_random_uuid(),
  cycle_id             uuid not null references public.appraisal_cycles (id) on delete cascade,
  employee_id          uuid not null references public.employees (id) on delete cascade,
  self_rating          smallint check (self_rating between 1 and 5),
  self_comment         text check (self_comment is null or length(self_comment) <= 2000),
  self_submitted_at    timestamptz,
  manager_rating       smallint check (manager_rating between 1 and 5),
  manager_comment      text check (manager_comment is null or length(manager_comment) <= 2000),
  manager_submitted_at timestamptz,
  reviewed_by          uuid references public.employees (id) on delete set null,
  created_at           timestamptz not null default now(),
  unique (cycle_id, employee_id)
);

create trigger appraisal_cycles_touch before update on public.appraisal_cycles
  for each row execute function public.touch_updated_at();
create trigger appraisal_cycles_audit after insert or update or delete on public.appraisal_cycles
  for each row execute function public.write_audit();
create trigger appraisals_audit after insert or update or delete on public.appraisals
  for each row execute function public.write_audit();

alter table public.appraisal_cycles enable row level security;
alter table public.appraisals enable row level security;

-- Everyone signed in sees the cycles (dates go on their calendar).
create policy appraisal_cycles_read on public.appraisal_cycles for select to authenticated
  using (me() is not null);
-- No direct reads of reviews: the functions below decide who sees which fields.
revoke insert, update, delete on public.appraisal_cycles, public.appraisals from authenticated;

-- Review period of a cycle (inclusive).
create or replace function public.appraisal_period(p_fy integer, p_half text, out period_from date, out period_to date)
language sql immutable set search_path = public as $$
  select case when p_half = 'H1' then make_date(p_fy, 4, 1) else make_date(p_fy, 10, 1) end,
         case when p_half = 'H1' then make_date(p_fy, 9, 30) else make_date(p_fy + 1, 3, 31) end
$$;

-- Who takes part: active people (not the super-admin account) who joined by the end of the half.
create or replace function public.is_appraisal_participant(p_cycle uuid, p_employee uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from appraisal_cycles c
      join employees e on e.id = p_employee
     where c.id = p_cycle and e.active and e.role <> 'super_admin'
       and e.joining_date <= (appraisal_period(c.fy_start, c.half)).period_to)
$$;
revoke execute on function public.is_appraisal_participant(uuid, uuid) from public, anon, authenticated;

create or replace function public._notify_cycle(p_cycle uuid, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (recipient_id, appraisal_cycle_id, kind, actor_id)
  select e.id, p_cycle, p_kind, me()
    from employees e
   where is_appraisal_participant(p_cycle, e.id);
end $$;
revoke execute on function public._notify_cycle(uuid, text) from public, anon, authenticated;

-- HR schedules a cycle, or moves / extends the window of one that isn't closed.
create or replace function public.schedule_appraisal_cycle(p_fy integer, p_half text, p_from date, p_to date, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id     uuid;
  v_status text;
  v_period record;
begin
  if not is_admin() then
    raise exception 'Only HR can schedule appraisal cycles' using errcode = 'insufficient_privilege';
  end if;
  if p_half not in ('H1', 'H2') or p_fy is null or p_fy not between 2000 and 2100 then
    raise exception 'Pick the financial year and half (H1 Apr–Sep or H2 Oct–Mar).';
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'The review window needs a start and an end date on or after it.';
  end if;
  if p_to - p_from > 30 then
    raise exception 'Keep the review window to a month or less (31 days).';
  end if;
  select * into v_period from appraisal_period(p_fy, p_half);
  if p_from < v_period.period_from or p_from > v_period.period_to + 60 then
    raise exception 'The window should start between % and %.', to_char(v_period.period_from, 'DD Mon YYYY'), to_char(v_period.period_to + 60, 'DD Mon YYYY');
  end if;

  select id, status into v_id, v_status from appraisal_cycles where fy_start = p_fy and half = p_half;
  if v_status = 'closed' then
    raise exception 'That cycle is already closed.';
  end if;

  if v_id is null then
    if p_to < ist_today() then
      raise exception 'The review window has to end today or later.';
    end if;
    insert into appraisal_cycles (fy_start, half, review_from, review_to, note, created_by)
    values (p_fy, p_half, p_from, p_to, nullif(trim(coalesce(p_note, '')), ''), me())
    returning id into v_id;
  else
    update appraisal_cycles
       set review_from = p_from, review_to = p_to, note = nullif(trim(coalesce(p_note, '')), '')
     where id = v_id;
  end if;
  perform _notify_cycle(v_id, 'appraisal_scheduled');
  return v_id;
end $$;

-- HR closes a cycle: results (manager ratings) become visible to each employee.
create or replace function public.close_appraisal_cycle(p_cycle uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then
    raise exception 'Only HR can close appraisal cycles' using errcode = 'insufficient_privilege';
  end if;
  update appraisal_cycles set status = 'closed', closed_at = now() where id = p_cycle and status = 'scheduled';
  if not found then
    raise exception 'That cycle is already closed or no longer exists.';
  end if;
  perform _notify_cycle(p_cycle, 'appraisal_closed');
end $$;

-- HR cancels a cycle nobody has started (no review submitted yet).
create or replace function public.cancel_appraisal_cycle(p_cycle uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then
    raise exception 'Only HR can cancel appraisal cycles' using errcode = 'insufficient_privilege';
  end if;
  if exists (select 1 from appraisals where cycle_id = p_cycle) then
    raise exception 'Reviews have already been submitted in this cycle. Close it instead.';
  end if;
  delete from appraisal_cycles where id = p_cycle and status = 'scheduled';
  if not found then
    raise exception 'That cycle is already closed or no longer exists.';
  end if;
end $$;

create or replace function public._open_cycle(p_cycle uuid) returns appraisal_cycles
language plpgsql stable security definer set search_path = public as $$
declare c appraisal_cycles;
begin
  select * into c from appraisal_cycles where id = p_cycle;
  if not found then raise exception 'That appraisal cycle no longer exists.'; end if;
  if c.status = 'closed' then raise exception 'This cycle is closed.'; end if;
  if ist_today() < c.review_from then
    raise exception 'Reviews open on %.', to_char(c.review_from, 'DD Mon YYYY');
  end if;
  if ist_today() > c.review_to then
    raise exception 'The review window ended on %. Ask HR to extend it.', to_char(c.review_to, 'DD Mon YYYY');
  end if;
  return c;
end $$;
revoke execute on function public._open_cycle(uuid) from public, anon, authenticated;

-- The employee's self-review. Final once submitted.
create or replace function public.submit_self_review(p_cycle uuid, p_rating integer, p_comment text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_me      uuid := me();
  v_manager uuid;
begin
  if v_me is null then raise exception 'Sign in again to continue.' using errcode = 'insufficient_privilege'; end if;
  perform _open_cycle(p_cycle);
  if not is_appraisal_participant(p_cycle, v_me) then
    raise exception 'You aren''t part of this appraisal cycle.';
  end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Pick a rating from 1 to 5.'; end if;
  p_comment := nullif(trim(coalesce(p_comment, '')), '');
  if p_comment is null or length(p_comment) < 10 then raise exception 'Write a few lines about your half-year.'; end if;
  if exists (select 1 from appraisals where cycle_id = p_cycle and employee_id = v_me and self_submitted_at is not null) then
    raise exception 'You''ve already submitted your self-review.';
  end if;

  insert into appraisals (cycle_id, employee_id, self_rating, self_comment, self_submitted_at)
  values (p_cycle, v_me, p_rating, p_comment, now())
  on conflict (cycle_id, employee_id)
  do update set self_rating = excluded.self_rating, self_comment = excluded.self_comment, self_submitted_at = excluded.self_submitted_at;

  select manager_id into v_manager from employees where id = v_me;
  if v_manager is not null then
    insert into notifications (recipient_id, appraisal_cycle_id, kind, actor_id)
    values (v_manager, p_cycle, 'appraisal_self_submitted', v_me);
  end if;
end $$;

-- The direct manager's review, after the self-review. Final once submitted.
create or replace function public.submit_manager_review(p_cycle uuid, p_employee uuid, p_rating integer, p_comment text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := me();
begin
  if v_me is null then raise exception 'Sign in again to continue.' using errcode = 'insufficient_privilege'; end if;
  perform _open_cycle(p_cycle);
  if not exists (select 1 from employees where id = p_employee and manager_id = v_me) then
    raise exception 'Only their direct manager can review them.' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from appraisals where cycle_id = p_cycle and employee_id = p_employee and self_submitted_at is not null) then
    raise exception 'Wait for their self-review first.';
  end if;
  if exists (select 1 from appraisals where cycle_id = p_cycle and employee_id = p_employee and manager_submitted_at is not null) then
    raise exception 'You''ve already submitted this review.';
  end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Pick a rating from 1 to 5.'; end if;
  p_comment := nullif(trim(coalesce(p_comment, '')), '');
  if p_comment is null or length(p_comment) < 10 then raise exception 'Write a few lines of feedback.'; end if;

  update appraisals
     set manager_rating = p_rating, manager_comment = p_comment, manager_submitted_at = now(), reviewed_by = v_me
   where cycle_id = p_cycle and employee_id = p_employee;

  insert into notifications (recipient_id, appraisal_cycle_id, kind, actor_id)
  values (p_employee, p_cycle, 'appraisal_manager_submitted', v_me);
end $$;

-- One appraisal, for the employee (manager's rating hidden until HR closes the cycle)
-- or for a manager anywhere above them. Nobody else, HR included, reads the content.
create or replace function public.appraisal_for(p_cycle uuid, p_employee uuid)
returns table (
  employee_id uuid, self_rating smallint, self_comment text, self_submitted_at timestamptz,
  manager_rating smallint, manager_comment text, manager_submitted_at timestamptz, reviewer_name text
)
language plpgsql stable security definer set search_path = public as $$
declare
  v_me     uuid := me();
  v_closed boolean;
  v_self   boolean := p_employee = me();
begin
  if v_me is null or not (v_self or is_in_chain(v_me, p_employee)) then
    raise exception 'You can only see your own appraisal and your team''s.' using errcode = 'insufficient_privilege';
  end if;
  select status = 'closed' into v_closed from appraisal_cycles where id = p_cycle;
  return query
    select a.employee_id, a.self_rating, a.self_comment, a.self_submitted_at,
           case when v_self and not v_closed then null else a.manager_rating end,
           case when v_self and not v_closed then null else a.manager_comment end,
           a.manager_submitted_at,
           r.full_name::text
      from appraisals a left join employees r on r.id = a.reviewed_by
     where a.cycle_id = p_cycle and a.employee_id = p_employee;
end $$;

-- Everyone below me in a cycle, with where their review stands.
create or replace function public.appraisal_team(p_cycle uuid)
returns table (employee_id uuid, full_name text, photo_url text, designation text, is_direct boolean,
               self_submitted boolean, manager_submitted boolean)
language sql stable security definer set search_path = public as $$
  select e.id, e.full_name::text, e.photo_url, e.designation, e.manager_id = me(),
         a.self_submitted_at is not null, a.manager_submitted_at is not null
    from employees e
    left join appraisals a on a.cycle_id = p_cycle and a.employee_id = e.id
   where me() is not null and is_in_chain(me(), e.id) and is_appraisal_participant(p_cycle, e.id)
   order by e.manager_id = me() desc, e.full_name
$$;

-- HR's progress view: who has submitted, never what they wrote.
create or replace function public.appraisal_progress(p_cycle uuid)
returns table (employee_id uuid, full_name text, manager_name text, self_submitted boolean, manager_submitted boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then
    raise exception 'Only HR sees cycle progress' using errcode = 'insufficient_privilege';
  end if;
  return query
    select e.id, e.full_name::text, m.full_name::text,
           coalesce(a.self_submitted_at is not null, false), coalesce(a.manager_submitted_at is not null, false)
      from employees e
      left join employees m on m.id = e.manager_id
      left join appraisals a on a.cycle_id = p_cycle and a.employee_id = e.id
     where is_appraisal_participant(p_cycle, e.id)
     order by e.full_name;
end $$;

revoke execute on function public.schedule_appraisal_cycle(integer, text, date, date, text) from public, anon;
revoke execute on function public.close_appraisal_cycle(uuid) from public, anon;
revoke execute on function public.cancel_appraisal_cycle(uuid) from public, anon;
revoke execute on function public.submit_self_review(uuid, integer, text) from public, anon;
revoke execute on function public.submit_manager_review(uuid, uuid, integer, text) from public, anon;
revoke execute on function public.appraisal_for(uuid, uuid) from public, anon;
revoke execute on function public.appraisal_team(uuid) from public, anon;
revoke execute on function public.appraisal_progress(uuid) from public, anon;
grant execute on function public.schedule_appraisal_cycle(integer, text, date, date, text) to authenticated;
grant execute on function public.close_appraisal_cycle(uuid) to authenticated;
grant execute on function public.cancel_appraisal_cycle(uuid) to authenticated;
grant execute on function public.submit_self_review(uuid, integer, text) to authenticated;
grant execute on function public.submit_manager_review(uuid, uuid, integer, text) to authenticated;
grant execute on function public.appraisal_for(uuid, uuid) to authenticated;
grant execute on function public.appraisal_team(uuid) to authenticated;
grant execute on function public.appraisal_progress(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 1:1 meetings between a manager and a direct report. Either one proposes a time;
-- once the other accepts it's on both calendars. Only those two see it.
-- ---------------------------------------------------------------------------
create table public.one_on_ones (
  id            uuid primary key default gen_random_uuid(),
  organiser_id  uuid not null references public.employees (id) on delete cascade,
  attendee_id   uuid not null references public.employees (id) on delete cascade,
  starts_at     timestamptz not null,
  minutes       integer not null check (minutes between 15 and 120),
  agenda        text check (agenda is null or length(agenda) <= 300),
  status        text not null default 'proposed' check (status in ('proposed', 'accepted', 'declined', 'cancelled')),
  response_note text check (response_note is null or length(response_note) <= 200),
  responded_at  timestamptz,
  created_at    timestamptz not null default now(),
  constraint one_on_ones_two_people check (organiser_id <> attendee_id)
);
create index one_on_ones_organiser_idx on public.one_on_ones (organiser_id, starts_at);
create index one_on_ones_attendee_idx on public.one_on_ones (attendee_id, starts_at);

alter table public.one_on_ones enable row level security;
create policy one_on_ones_read on public.one_on_ones for select to authenticated
  using (organiser_id = me() or attendee_id = me());
revoke insert, update, delete on public.one_on_ones from authenticated;

create or replace function public.propose_one_on_one(p_with uuid, p_starts timestamptz, p_minutes integer, p_agenda text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := me();
  v_id uuid;
begin
  if v_me is null then raise exception 'Sign in again to continue.' using errcode = 'insufficient_privilege'; end if;
  if not exists (select 1 from employees where id = p_with and active and manager_id = v_me)
     and not exists (select 1 from employees me_row join employees m on m.id = me_row.manager_id and m.active
                      where me_row.id = v_me and me_row.manager_id = p_with) then
    raise exception '1:1s are between a manager and their direct report.' using errcode = 'insufficient_privilege';
  end if;
  if p_starts is null or p_starts <= now() then raise exception 'Pick a time in the future.'; end if;
  if p_starts > now() + interval '90 days' then raise exception 'Schedule within the next 90 days.'; end if;
  if p_minutes is null or p_minutes not between 15 and 120 then raise exception 'A 1:1 lasts 15 minutes to 2 hours.'; end if;
  if exists (
    select 1 from one_on_ones o
     where o.status in ('proposed', 'accepted')
       and (v_me in (o.organiser_id, o.attendee_id) or p_with in (o.organiser_id, o.attendee_id))
       and tstzrange(o.starts_at, o.starts_at + make_interval(mins => o.minutes)) && tstzrange(p_starts, p_starts + make_interval(mins => p_minutes))
  ) then
    raise exception 'One of you already has a 1:1 at that time.';
  end if;

  insert into one_on_ones (organiser_id, attendee_id, starts_at, minutes, agenda)
  values (v_me, p_with, p_starts, p_minutes, nullif(trim(coalesce(p_agenda, '')), ''))
  returning id into v_id;
  insert into notifications (recipient_id, meeting_id, kind, actor_id) values (p_with, v_id, 'meeting_proposed', v_me);
  return v_id;
end $$;

create or replace function public.respond_one_on_one(p_id uuid, p_accept boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare o one_on_ones;
begin
  select * into o from one_on_ones where id = p_id for update;
  if not found or o.attendee_id is distinct from me() then
    raise exception 'Only the person invited can answer.' using errcode = 'insufficient_privilege';
  end if;
  if o.status <> 'proposed' then raise exception 'This 1:1 is already %.', o.status; end if;
  if o.starts_at <= now() then raise exception 'That time has passed. Ask for a new 1:1.'; end if;

  update one_on_ones
     set status = case when p_accept then 'accepted' else 'declined' end,
         response_note = nullif(trim(coalesce(p_note, '')), ''), responded_at = now()
   where id = p_id;
  insert into notifications (recipient_id, meeting_id, kind, actor_id)
  values (o.organiser_id, p_id, case when p_accept then 'meeting_accepted' else 'meeting_declined' end, o.attendee_id);
  update notifications set read_at = now()
   where meeting_id = p_id and recipient_id = o.attendee_id and kind = 'meeting_proposed' and read_at is null;
end $$;

create or replace function public.cancel_one_on_one(p_id uuid, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  o     one_on_ones;
  v_me  uuid := me();
begin
  select * into o from one_on_ones where id = p_id for update;
  if not found or v_me is null or v_me not in (o.organiser_id, o.attendee_id) then
    raise exception 'That 1:1 isn''t yours.' using errcode = 'insufficient_privilege';
  end if;
  if o.status not in ('proposed', 'accepted') then raise exception 'This 1:1 is already %.', o.status; end if;
  if o.starts_at <= now() then raise exception 'That 1:1 has already started.'; end if;

  update one_on_ones set status = 'cancelled', response_note = nullif(trim(coalesce(p_note, '')), ''), responded_at = now()
   where id = p_id;
  insert into notifications (recipient_id, meeting_id, kind, actor_id)
  values (case when v_me = o.organiser_id then o.attendee_id else o.organiser_id end, p_id, 'meeting_cancelled', v_me);
  update notifications set read_at = now() where meeting_id = p_id and recipient_id = v_me and read_at is null;
end $$;

revoke execute on function public.propose_one_on_one(uuid, timestamptz, integer, text) from public, anon;
revoke execute on function public.respond_one_on_one(uuid, boolean, text) from public, anon;
revoke execute on function public.cancel_one_on_one(uuid, text) from public, anon;
grant execute on function public.propose_one_on_one(uuid, timestamptz, integer, text) to authenticated;
grant execute on function public.respond_one_on_one(uuid, boolean, text) to authenticated;
grant execute on function public.cancel_one_on_one(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Notifications: new kinds, links to cycles and meetings, and a pushed_at mark
-- ---------------------------------------------------------------------------
alter table public.notifications
  add column appraisal_cycle_id uuid references public.appraisal_cycles (id) on delete cascade,
  add column meeting_id uuid references public.one_on_ones (id) on delete cascade,
  add column pushed_at timestamptz;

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
  'attendance_corrected',
  'appraisal_scheduled',
  'appraisal_self_submitted',
  'appraisal_manager_submitted',
  'appraisal_closed',
  'meeting_proposed',
  'meeting_accepted',
  'meeting_declined',
  'meeting_cancelled'
]));

-- Birthdays reach the person's own team only: their manager, their direct reports and
-- colleagues with the same manager (and a greeting for themselves). Not the whole company.
create or replace function public.shares_team(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from employees a join employees b on b.id = p_b
     where a.id = p_a
       and (a.id = b.id or a.manager_id = b.id or b.manager_id = a.id
            or (a.manager_id is not null and a.manager_id = b.manager_id)))
$$;
revoke execute on function public.shares_team(uuid, uuid) from public, anon, authenticated;

create or replace function public.sync_my_notifications()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := me();
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_day int := extract(day from v_today)::int;
  v_window_start date;
begin
  if v_me is null then
    return;
  end if;

  -- 1. Birthdays today in my team (and my own)
  insert into public.notifications (recipient_id, kind, actor_id, event_date, detail)
  select v_me, 'birthday_today', e.id, v_today, e.full_name
    from public.employees e
   where e.active = true
     and e.role <> 'super_admin'
     and e.date_of_birth is not null
     and extract(month from e.date_of_birth) = extract(month from v_today)
     and extract(day from e.date_of_birth) = extract(day from v_today)
     and shares_team(v_me, e.id)
  on conflict do nothing;

  -- 2. Monthly 25th-5th salary & payslips visibility reminder (once per payout window)
  if public.is_payslip_window_open()
     and (
       exists (select 1 from public.employee_salaries where employee_id = v_me)
       or exists (select 1 from public.payslips where employee_id = v_me)
     ) then
    v_window_start := case
      when v_day >= 25 then date_trunc('month', v_today)::date + 24
      else (date_trunc('month', v_today) - interval '1 month')::date + 24
    end;
    insert into public.notifications (recipient_id, kind, actor_id, event_date, detail)
    values (v_me, 'salary_window_open', null, v_window_start, to_char(v_window_start, 'YYYY-MM'))
    on conflict do nothing;
  end if;

  -- 3. Unresolved missed-punch sessions in the past 7 days that do not yet have a pending regularisation request
  insert into public.notifications (recipient_id, kind, actor_id, event_date, detail)
  select v_me, 'missed_punch_reminder', null, s.work_date, s.work_date::text
    from public.attendance_sessions s
   where s.employee_id = v_me
     and s.status = 'missed_punch'
     and s.work_date >= v_today - 7
     and not exists (
       select 1
         from public.requests r
        where r.requester_id = v_me
          and r.kind = 'regularisation'
          and r.status = 'pending'
          and r.start_date = s.work_date
     )
  on conflict do nothing;
end $$;

-- Remove birthday notices already sent outside the person's team.
delete from public.notifications n
 where n.kind = 'birthday_today' and n.actor_id is not null and not public.shares_team(n.recipient_id, n.actor_id);

-- One definition of a notification's details, used by the list (mine only) and by push delivery.
create or replace function public._notification_rows(p_recipient uuid, p_id uuid, p_limit integer)
returns table (
  id uuid, kind text, read_at timestamptz, created_at timestamptz,
  request_id uuid, actor_id uuid, actor_name text, requester_name text, request_kind request_kind,
  leave_type text, start_date date, end_date date, half half_day,
  expense_id uuid, expense_category expense_category, expense_amount numeric,
  badge_award_id uuid, badge_name text, badge_icon badge_icon,
  event_date date, detail text, question_body text,
  appraisal_cycle_id uuid, cycle_fy integer, cycle_half text, cycle_from date, cycle_to date,
  meeting_id uuid, meeting_starts_at timestamptz, meeting_minutes integer,
  recipient_id uuid
)
language sql stable security definer set search_path = public as $$
  select n.id, n.kind, n.read_at, n.created_at,
         n.request_id, n.actor_id, a.full_name::text, coalesce(q.full_name, xe.full_name)::text, r.kind,
         t.name::text, r.start_date, r.end_date, r.half,
         n.expense_id, x.category, x.amount,
         n.badge_award_id, b.name::text, b.icon,
         n.event_date, n.detail,
         case when n.request_id is not null and n.kind in ('request_question', 'request_reply') then (
           select m.body from request_messages m where m.request_id = n.request_id order by m.created_at desc limit 1)
         end,
         n.appraisal_cycle_id, c.fy_start, c.half, c.review_from, c.review_to,
         n.meeting_id, o.starts_at, o.minutes,
         n.recipient_id
    from notifications n
    left join employees a on a.id = n.actor_id
    left join requests r on r.id = n.request_id
    left join employees q on q.id = r.requester_id
    left join leave_types t on t.id = r.leave_type_id
    left join expense_claims x on x.id = n.expense_id
    left join employees xe on xe.id = x.employee_id
    left join badge_awards w on w.id = n.badge_award_id
    left join badges b on b.id = w.badge_id
    left join appraisal_cycles c on c.id = n.appraisal_cycle_id
    left join one_on_ones o on o.id = n.meeting_id
   where p_recipient is not null and n.recipient_id = p_recipient
     and (p_id is null or n.id = p_id)
   order by n.created_at desc
   limit least(greatest(p_limit, 1), 200)
$$;
revoke execute on function public._notification_rows(uuid, uuid, integer) from public, anon, authenticated;

drop function if exists public.my_notifications(integer);
-- p_id picks one notification (opening a pop-up goes through this). Always only my own.
create function public.my_notifications(p_limit integer default 50, p_id uuid default null)
returns table (
  id uuid, kind text, read_at timestamptz, created_at timestamptz,
  request_id uuid, actor_id uuid, actor_name text, requester_name text, request_kind request_kind,
  leave_type text, start_date date, end_date date, half half_day,
  expense_id uuid, expense_category expense_category, expense_amount numeric,
  badge_award_id uuid, badge_name text, badge_icon badge_icon,
  event_date date, detail text, question_body text,
  appraisal_cycle_id uuid, cycle_fy integer, cycle_half text, cycle_from date, cycle_to date,
  meeting_id uuid, meeting_starts_at timestamptz, meeting_minutes integer
)
language sql stable security definer set search_path = public as $$
  select id, kind, read_at, created_at, request_id, actor_id, actor_name, requester_name, request_kind,
         leave_type, start_date, end_date, half, expense_id, expense_category, expense_amount,
         badge_award_id, badge_name, badge_icon, event_date, detail, question_body,
         appraisal_cycle_id, cycle_fy, cycle_half, cycle_from, cycle_to, meeting_id, meeting_starts_at, meeting_minutes
    from _notification_rows(me(), p_id, p_limit)
$$;
revoke execute on function public.my_notifications(integer, uuid) from public, anon;
grant execute on function public.my_notifications(integer, uuid) to authenticated;


-- ---------------------------------------------------------------------------
-- Pop-up (Web Push) delivery. Each browser that turns pop-ups on registers here;
-- a device belongs to whoever signed in on it last, so pop-ups never reach the
-- previous user. A new notification asks the app (/api/push) to deliver it.
-- ---------------------------------------------------------------------------
create table public.push_subscriptions (
  endpoint     text primary key check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  employee_id  uuid not null references public.employees (id) on delete cascade,
  p256dh       text not null check (length(p256dh) <= 200),
  auth         text not null check (length(auth) <= 100),
  user_agent   text check (user_agent is null or length(user_agent) <= 300),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index push_subscriptions_employee_idx on public.push_subscriptions (employee_id);
alter table public.push_subscriptions enable row level security;
create policy push_subscriptions_read on public.push_subscriptions for select to authenticated
  using (employee_id = me());
revoke insert, update, delete on public.push_subscriptions from authenticated;

create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_agent text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if me() is null then raise exception 'Sign in again to continue.' using errcode = 'insufficient_privilege'; end if;
  insert into push_subscriptions (endpoint, employee_id, p256dh, auth, user_agent)
  values (p_endpoint, me(), p_p256dh, p_auth, left(p_agent, 300))
  on conflict (endpoint) do update
    set employee_id = excluded.employee_id, p256dh = excluded.p256dh, auth = excluded.auth,
        user_agent = excluded.user_agent, updated_at = now();
end $$;

create or replace function public.remove_push_subscription(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from push_subscriptions where endpoint = p_endpoint and employee_id = me()
$$;

revoke execute on function public.save_push_subscription(text, text, text, text) from public, anon;
revoke execute on function public.remove_push_subscription(text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;
grant execute on function public.remove_push_subscription(text) to authenticated;

-- Where the app lives, for the delivery call. Set once from the SQL editor:
--   select public.set_push_app_url('https://venxr-people-liart.vercel.app');
create table public.push_settings (
  id         boolean primary key default true check (id),
  app_url    text not null check (app_url ~ '^https?://[^ ]+$'),
  updated_at timestamptz not null default now()
);
alter table public.push_settings enable row level security;  -- no policy: nobody reads it through the API
revoke insert, update, delete on public.push_settings from authenticated;

create or replace function public.set_push_app_url(p_url text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_super_admin() then
    raise exception 'Only the super-admin can change this' using errcode = 'insufficient_privilege';
  end if;
  insert into push_settings (id, app_url) values (true, rtrim(trim(p_url), '/'))
  on conflict (id) do update set app_url = excluded.app_url, updated_at = now();
end $$;
revoke execute on function public.set_push_app_url(text) from public, anon;
grant execute on function public.set_push_app_url(text) to authenticated, service_role;

do $$
begin
  create extension if not exists pg_net;
exception when others then
  raise notice 'pg_net is not available (%); pop-ups stay off until it is enabled', sqlerrm;
end $$;

create or replace function public._push_new_notification() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_url text;
begin
  select app_url into v_url from push_settings where id;
  if v_url is null
     or not exists (select 1 from pg_extension where extname = 'pg_net')
     or not exists (select 1 from push_subscriptions where employee_id = new.recipient_id) then
    return null;
  end if;
  perform net.http_post(
    url := v_url || '/api/push',
    body := jsonb_build_object('id', new.id),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
  return null;
exception when others then
  return null;  -- delivery is best effort; never block the action that notified
end $$;
revoke execute on function public._push_new_notification() from public, anon, authenticated;

create trigger notifications_push after insert on public.notifications
  for each row execute function public._push_new_notification();

-- Called by /api/push with the service key: claims a fresh notification once and returns
-- what the pop-up needs. A notification is pushed at most once, only to its recipient.
create or replace function public.claim_push(p_id uuid)
returns table (
  id uuid, kind text, recipient_id uuid, actor_id uuid, actor_name text, request_id uuid, request_kind request_kind,
  leave_type text, start_date date, end_date date, half half_day, expense_id uuid, expense_amount numeric,
  badge_award_id uuid, badge_name text, event_date date, detail text, question_body text,
  appraisal_cycle_id uuid, cycle_fy integer, cycle_half text, cycle_from date, cycle_to date,
  meeting_id uuid, meeting_starts_at timestamptz, meeting_minutes integer
)
language plpgsql security definer set search_path = public as $$
declare v_recipient uuid;
begin
  update notifications set pushed_at = now()
   where notifications.id = p_id and pushed_at is null and read_at is null and created_at > now() - interval '1 hour'
  returning notifications.recipient_id into v_recipient;
  if v_recipient is null then return; end if;
  return query
    select r.id, r.kind, r.recipient_id, r.actor_id, r.actor_name, r.request_id, r.request_kind,
           r.leave_type, r.start_date, r.end_date, r.half, r.expense_id, r.expense_amount,
           r.badge_award_id, r.badge_name, r.event_date, r.detail, r.question_body,
           r.appraisal_cycle_id, r.cycle_fy, r.cycle_half, r.cycle_from, r.cycle_to,
           r.meeting_id, r.meeting_starts_at, r.meeting_minutes
      from _notification_rows(v_recipient, p_id, 1) r;
end $$;
revoke execute on function public.claim_push(uuid) from public, anon, authenticated;
grant execute on function public.claim_push(uuid) to service_role;
