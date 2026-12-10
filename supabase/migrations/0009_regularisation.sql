-- Venxr People — S6: regularisation of a missed or late punch (AC-M1-08 link, 15, 16, 17).
-- A regularisation is a request of kind 'regularisation' for one past date with the
-- actual check-in and check-out times. It uses the S4 routing, questions and
-- notifications. On approval a trigger replaces that day's sessions with one
-- 'regularised' session, in the same transaction as the decision.

alter table public.requests
  add column reg_check_in_at  timestamptz,
  add column reg_check_out_at timestamptz,
  add constraint requests_regularisation_times check (
    (kind = 'regularisation') = (reg_check_in_at is not null and reg_check_out_at is not null)
    and (reg_check_out_at is null or reg_check_out_at > reg_check_in_at));

create or replace function public.submit_regularisation(p_date date, p_in time, p_out time, p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_me  uuid := me();
  v_in  timestamptz;
  v_out timestamptz;
  v_id  uuid;
begin
  if v_me is null then
    raise exception 'Sign in again to continue.' using errcode = 'insufficient_privilege';
  end if;

  p_reason := nullif(trim(p_reason), '');
  if p_reason is null then raise exception 'Add a short reason, e.g. "Forgot to check out".'; end if;
  if length(p_reason) > 500 then raise exception 'Keep the reason under 500 characters.'; end if;
  if p_date is null or p_in is null or p_out is null then raise exception 'Pick the date and both times.'; end if;
  if p_date >= ist_today() then raise exception 'You can regularise only past days. Today''s attendance is still open.'; end if;
  if p_date < ist_today() - 7 then raise exception 'You can regularise only the last 7 days. Ask HR for older days.'; end if;
  if p_out <= p_in then raise exception 'Check-out must be after check-in.'; end if;
  if is_on_leave(v_me, p_date) then raise exception 'You were on approved leave that day.'; end if;

  -- Serialise per person so two quick taps can't create two pending requests.
  perform 1 from employees where id = v_me for update;
  if exists (select 1 from requests where requester_id = v_me and kind = 'regularisation'
               and status = 'pending' and start_date = p_date) then
    raise exception 'You already have a pending regularisation for %.', to_char(p_date, 'FMDD Mon');
  end if;

  v_in  := (p_date + p_in) at time zone 'Asia/Kolkata';
  v_out := (p_date + p_out) at time zone 'Asia/Kolkata';

  insert into requests (kind, requester_id, reason, start_date, end_date, days, reg_check_in_at, reg_check_out_at)
  values ('regularisation', v_me, p_reason, p_date, p_date, 1, v_in, v_out)
  returning id into v_id;

  perform _notify_approvers(v_id);
  return v_id;
end $$;

-- On approval: that day's sessions become one regularised session with the given times.
create or replace function public.apply_regularisation() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from attendance_sessions
   where employee_id = new.requester_id and work_date = new.start_date;
  insert into attendance_sessions
    (employee_id, work_date, mode, check_in_at, check_out_at, status, minutes)
  values
    (new.requester_id, new.start_date,
     case when has_approved_wfh(new.requester_id, new.start_date) then 'wfh'::attendance_mode else 'office'::attendance_mode end,
     new.reg_check_in_at, new.reg_check_out_at, 'regularised',
     floor(extract(epoch from (new.reg_check_out_at - new.reg_check_in_at)) / 60));
  return new;
end $$;

create trigger requests_apply_regularisation
  after update of status on public.requests
  for each row
  when (new.kind = 'regularisation' and new.status = 'approved' and old.status is distinct from 'approved')
  execute function public.apply_regularisation();

revoke execute on function public.apply_regularisation() from public, anon, authenticated;
revoke execute on function public.submit_regularisation(date, time, time, text) from public, anon;
grant execute on function public.submit_regularisation(date, time, time, text) to authenticated;
