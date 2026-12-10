-- Venxr People — S2: GPS check-in / check-out and missed punches.
-- AC-M1-01, 02, 03, 06, 07, 08, 12, 14, 18. Every write goes through the RPCs below;
-- the table has no insert/update/delete policies, so direct writes are refused.

create type public.attendance_mode as enum ('office', 'wfh');
create type public.attendance_status as enum ('open', 'closed', 'missed_punch', 'regularised');

create table public.attendance_sessions (
  id                  uuid primary key default gen_random_uuid(),
  employee_id         uuid not null references public.employees (id) on delete cascade,
  work_date           date not null,
  mode                public.attendance_mode not null,
  office_id           uuid references public.offices (id) on delete set null,
  check_in_at         timestamptz not null default now(),
  check_in_lat        double precision,
  check_in_lng        double precision,
  check_in_accuracy_m double precision,
  check_out_at        timestamptz,
  check_out_lat       double precision,
  check_out_lng       double precision,
  check_out_accuracy_m double precision,
  status              public.attendance_status not null default 'open',
  minutes             integer not null default 0 check (minutes >= 0),
  created_at          timestamptz not null default now(),
  constraint attendance_checkout_after_checkin check (check_out_at is null or check_out_at >= check_in_at)
);
create index attendance_employee_date_idx on public.attendance_sessions (employee_id, work_date);
-- At most one running session per person.
create unique index attendance_one_open_idx on public.attendance_sessions (employee_id) where status = 'open';

alter table public.attendance_sessions enable row level security;
create policy attendance_read on public.attendance_sessions
  for select to authenticated
  using (employee_id = me() or is_admin() or is_in_chain(me(), employee_id));

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.today_ist() returns date
language sql stable as $$
  select (now() at time zone 'Asia/Kolkata')::date
$$;

create or replace function public.distance_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 2 * 6371000 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))
$$;

-- Approved WFH on a date unlocks check-in from anywhere. S5 (WFH) replaces this body.
create or replace function public.has_approved_wfh(p_employee uuid, p_date date) returns boolean
language sql stable security definer set search_path = public as $$
  select false
$$;

-- Sessions still open from an earlier day become missed punches worth 0 minutes
-- (decision-log #4); the employee fixes them with a regularisation (S6).
create or replace function public.close_missed_punches(p_employee uuid default null) returns integer
language plpgsql security definer set search_path = public as $$
declare
  n integer;
begin
  update attendance_sessions
     set status = 'missed_punch', minutes = 0
   where status = 'open'
     and work_date < today_ist()
     and (p_employee is null or employee_id = p_employee);
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.close_missed_punches(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Check-in / check-out. Both return jsonb: { ok, code, message, ... } so the app
-- can show the exact reason (distance, accuracy) without parsing errors.
-- ---------------------------------------------------------------------------

create or replace function public.check_in(p_lat double precision, p_lng double precision, p_accuracy double precision)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := me();
  v_consent timestamptz;
  v_today date := today_ist();
  v_office record;
  v_wfh boolean;
  v_id uuid;
begin
  if v_me is null then
    raise exception 'Not signed in as an active employee';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    return jsonb_build_object('ok', false, 'code', 'bad_location', 'message', 'Your phone sent an invalid location. Try again.');
  end if;

  select location_consent_at into v_consent from employees where id = v_me;
  if v_consent is null then
    return jsonb_build_object('ok', false, 'code', 'consent', 'message', 'Allow location use for attendance first.');
  end if;

  perform close_missed_punches(v_me);

  if exists (select 1 from attendance_sessions where employee_id = v_me and status = 'open') then
    return jsonb_build_object('ok', false, 'code', 'already_in', 'message', 'You are already checked in.');
  end if;

  v_wfh := has_approved_wfh(v_me, v_today);

  select o.id, o.name, o.radius_m, distance_m(p_lat, p_lng, o.latitude, o.longitude) as dist
    into v_office
    from offices o
   order by distance_m(p_lat, p_lng, o.latitude, o.longitude)
   limit 1;

  if v_office.id is not null and v_office.dist <= v_office.radius_m and coalesce(p_accuracy, 1e9) <= 100 then
    insert into attendance_sessions (employee_id, work_date, mode, office_id, check_in_lat, check_in_lng, check_in_accuracy_m)
    values (v_me, v_today, 'office', v_office.id, p_lat, p_lng, p_accuracy)
    returning id into v_id;
    return jsonb_build_object('ok', true, 'code', 'office', 'session_id', v_id, 'office_name', v_office.name,
                              'distance_m', round(v_office.dist));
  end if;

  if v_wfh then
    insert into attendance_sessions (employee_id, work_date, mode, check_in_lat, check_in_lng, check_in_accuracy_m)
    values (v_me, v_today, 'wfh', p_lat, p_lng, p_accuracy)
    returning id into v_id;
    return jsonb_build_object('ok', true, 'code', 'wfh', 'session_id', v_id);
  end if;

  if v_office.id is null then
    return jsonb_build_object('ok', false, 'code', 'no_office', 'message', 'No office location is set up yet. Ask your super-admin.');
  end if;
  if coalesce(p_accuracy, 1e9) > 100 then
    return jsonb_build_object('ok', false, 'code', 'accuracy', 'accuracy_m', round(coalesce(p_accuracy, -1)),
                              'message', 'Location isn''t precise enough. Move near a window and try again.');
  end if;
  return jsonb_build_object('ok', false, 'code', 'outside', 'office_name', v_office.name, 'distance_m', round(v_office.dist),
                            'message', 'You are outside the office area.');
end $$;

create or replace function public.check_out(p_lat double precision, p_lng double precision, p_accuracy double precision)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := me();
  v_session attendance_sessions;
  v_minutes integer;
begin
  if v_me is null then
    raise exception 'Not signed in as an active employee';
  end if;

  perform close_missed_punches(v_me);

  select * into v_session from attendance_sessions where employee_id = v_me and status = 'open' for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'not_in', 'message', 'You are not checked in.');
  end if;

  v_minutes := floor(extract(epoch from (now() - v_session.check_in_at)) / 60);
  update attendance_sessions
     set check_out_at = now(), check_out_lat = p_lat, check_out_lng = p_lng, check_out_accuracy_m = p_accuracy,
         status = 'closed', minutes = v_minutes
   where id = v_session.id;

  return jsonb_build_object('ok', true, 'code', 'closed', 'minutes', v_minutes,
    'today_minutes', (select coalesce(sum(minutes), 0) from attendance_sessions
                       where employee_id = v_me and work_date = v_session.work_date and status in ('closed', 'regularised')));
end $$;

revoke execute on function public.check_in(double precision, double precision, double precision) from public, anon;
revoke execute on function public.check_out(double precision, double precision, double precision) from public, anon;
grant execute on function public.check_in(double precision, double precision, double precision) to authenticated;
grant execute on function public.check_out(double precision, double precision, double precision) to authenticated;

-- ---------------------------------------------------------------------------
-- Nightly safety net: just after midnight IST (00:01 = 18:31 UTC) the previous day's
-- forgotten sessions become missed punches.
-- check_in / check_out also close them, so attendance stays right without cron.
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('close-missed-punches', '31 18 * * *', 'select public.close_missed_punches()');
  end if;
end $$;
