-- Venxr People: automatic check-out after 30 minutes outside every office.
-- The phone watches location only while the app is open and the person has an
-- office session running (a PWA cannot track in the background). When it has seen
-- them outside for 30 minutes it calls auto_check_out(); the server re-checks
-- everything and closes the session at the time they left.

alter table public.attendance_sessions
  add column auto_checked_out boolean not null default false;

create or replace function public.auto_check_out(
  p_lat double precision, p_lng double precision, p_accuracy double precision, p_outside_since timestamptz)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_me      uuid := me();
  v_session attendance_sessions;
  v_inside  boolean;
  v_minutes integer;
begin
  if v_me is null then
    raise exception 'Not signed in as an active employee';
  end if;

  select * into v_session from attendance_sessions where employee_id = v_me and status = 'open' for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'not_in', 'message', 'You are not checked in.');
  end if;
  if v_session.mode <> 'office' then
    return jsonb_build_object('ok', false, 'code', 'wfh', 'message', 'WFH sessions are not checked out automatically.');
  end if;
  if p_outside_since is null or p_outside_since < v_session.check_in_at or p_outside_since > now() then
    return jsonb_build_object('ok', false, 'code', 'bad_time', 'message', 'The time you left is not valid.');
  end if;
  if now() - p_outside_since < interval '29 minutes' then
    return jsonb_build_object('ok', false, 'code', 'too_soon', 'message', 'Not outside for 30 minutes yet.');
  end if;
  if p_lat is null or p_lng is null or coalesce(p_accuracy, 1e9) > 100 then
    return jsonb_build_object('ok', false, 'code', 'accuracy', 'message', 'Location isn''t precise enough to be sure you left.');
  end if;

  -- Outside means outside every office, even allowing for GPS error.
  select exists (
    select 1 from offices o
     where distance_m(p_lat, p_lng, o.latitude, o.longitude) - p_accuracy <= o.radius_m
  ) into v_inside;
  if v_inside then
    return jsonb_build_object('ok', false, 'code', 'inside', 'message', 'You are still at an office.');
  end if;

  v_minutes := floor(extract(epoch from (p_outside_since - v_session.check_in_at)) / 60);
  update attendance_sessions
     set check_out_at = p_outside_since, check_out_lat = p_lat, check_out_lng = p_lng,
         check_out_accuracy_m = p_accuracy, status = 'closed', minutes = v_minutes, auto_checked_out = true
   where id = v_session.id;

  return jsonb_build_object('ok', true, 'code', 'auto_closed', 'minutes', v_minutes, 'checked_out_at', p_outside_since);
end $$;

revoke execute on function public.auto_check_out(double precision, double precision, double precision, timestamptz) from public, anon;
grant execute on function public.auto_check_out(double precision, double precision, double precision, timestamptz) to authenticated;
