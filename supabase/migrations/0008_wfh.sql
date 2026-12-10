-- Venxr People — S5: work-from-home requests, the monthly WFH limit, and remote
-- check-in on approved WFH days. AC-M3-01…04, 06, 07 and AC-M1-09.
-- WFH reuses the S4 request engine: approval routing, questions, notifications and
-- decide_request() work unchanged for kind = 'wfh' (no balance to deduct).

-- Approved WFH on a date (full or half day) unlocks check-in from anywhere.
-- Replaces the stub from 0004_attendance.sql.
create or replace function public.has_approved_wfh(p_employee uuid, p_date date) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
      from request_days d
      join requests r on r.id = d.request_id
     where r.requester_id = p_employee
       and r.kind = 'wfh'
       and r.status = 'approved'
       and d.day = p_date
  )
$$;

-- WFH days (pending + approved) the person already has in the month of p_day.
create or replace function public.wfh_days_used(p_employee uuid, p_day date) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(sum(d.portion), 0)
    from request_days d
    join requests r on r.id = d.request_id
   where r.requester_id = p_employee
     and r.kind = 'wfh'
     and r.status in ('pending', 'approved')
     and date_trunc('month', d.day) = date_trunc('month', p_day)
$$;

create or replace function public.submit_wfh(p_start date, p_end date, p_half public.half_day, p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_me      uuid := me();
  v_limit   integer;
  v_count   integer;
  v_days    numeric;
  v_month   record;
  v_used    numeric;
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
  if p_end - p_start > 31 then raise exception 'One WFH request can cover at most a month. Split it into two requests.'; end if;
  if p_start < ist_today() then raise exception 'WFH can only be requested for today or later.'; end if;

  select count(*) into v_count from request_dates(p_start, p_end);
  if v_count = 0 then raise exception 'These dates are weekends. Nothing to request.'; end if;
  v_days := case when p_half is null then v_count else 0.5 end;

  -- Serialise this person's submissions so two quick taps can't both pass the limit.
  perform 1 from employees where id = v_me for update;

  perform _assert_no_overlap(v_me, p_start, p_end, p_half);

  -- Monthly limit (AC-M3-07): pending + approved + this request, per calendar month.
  select wfh_days_per_month into v_limit from company_settings;
  if v_limit is not null then
    for v_month in
      select date_trunc('month', d)::date as month_start,
             sum(case when p_half is null then 1 else 0.5 end) as new_days
        from request_dates(p_start, p_end) d
       group by 1
    loop
      v_used := wfh_days_used(v_me, v_month.month_start);
      if v_used + v_month.new_days > v_limit then
        raise exception 'You have % left in % (limit % a month).',
          case greatest(v_limit - v_used, 0) when 1 then '1 WFH day'
               else trim_scale(greatest(v_limit - v_used, 0))::text || ' WFH days' end,
          to_char(v_month.month_start, 'FMMonth'), v_limit;
      end if;
    end loop;
  end if;

  insert into requests (kind, requester_id, reason, start_date, end_date, half, days)
  values ('wfh', v_me, p_reason, p_start, p_end, p_half, v_days)
  returning id into v_id;

  insert into request_days (request_id, day, portion, half)
  select v_id, d, case when p_half is null then 1 else 0.5 end, p_half
    from request_dates(p_start, p_end) d;

  perform _notify_approvers(v_id);
  return v_id;
end $$;

-- Internal helpers: check_in() and submit_wfh() call them with definer rights.
revoke execute on function public.has_approved_wfh(uuid, date) from public, anon, authenticated;
revoke execute on function public.wfh_days_used(uuid, date) from public, anon, authenticated;
revoke execute on function public.submit_wfh(date, date, public.half_day, text) from public, anon;
grant execute on function public.submit_wfh(date, date, public.half_day, text) to authenticated;
