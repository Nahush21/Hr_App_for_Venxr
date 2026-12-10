-- S5 checks: WFH requests, monthly limit, leave/WFH conflicts, remote check-in
-- (AC-M3-01…04, 07, AC-M1-09). Rolled back. Dates are in the month after next,
-- starting on its first Monday, so Mon–Thu always share a month.
begin;

insert into public.employees (id, email, full_name, role, manager_id) values
  ('00000000-0000-0000-0000-0000000005a2', 's5-lead@example.test', 'S5 Lead', 'manager', null);
insert into public.employees (id, email, full_name, role, manager_id, location_consent_at) values
  ('00000000-0000-0000-0000-0000000005a3', 's5-dev@example.test',  'S5 Dev',  'employee', '00000000-0000-0000-0000-0000000005a2', now()),
  ('00000000-0000-0000-0000-0000000005a4', 's5-peer@example.test', 'S5 Peer', 'employee', '00000000-0000-0000-0000-0000000005a2', now());
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000005b2', 's5-lead@example.test'),
  ('00000000-0000-0000-0000-0000000005b3', 's5-dev@example.test'),
  ('00000000-0000-0000-0000-0000000005b4', 's5-peer@example.test');
insert into public.offices (name, latitude, longitude, radius_m) values ('S5 Office', 5.0, 2.0, 150);
insert into public.leave_types (id, name, yearly_quota) values ('00000000-0000-0000-0000-0000000005c1', 'S5 Casual', 10);
update public.company_settings set wfh_days_per_month = 3;

create function pg_temp.mon() returns date language sql stable as $$
  select m + ((8 - extract(isodow from m)::int) % 7)
    from (select (date_trunc('month', public.ist_today()) + interval '2 months')::date m) x
$$;
grant execute on function pg_temp.mon() to authenticated;

-- Dev already has approved full-day leave on the next Tuesday, and a first-half leave on the next Wednesday.
with r as (
  insert into public.requests (kind, requester_id, status, reason, leave_type_id, start_date, end_date, half, days)
  values ('leave', '00000000-0000-0000-0000-0000000005a3', 'approved', 'Trip', '00000000-0000-0000-0000-0000000005c1', pg_temp.mon() + 8, pg_temp.mon() + 8, null, 1),
         ('leave', '00000000-0000-0000-0000-0000000005a3', 'approved', 'Doctor', '00000000-0000-0000-0000-0000000005c1', pg_temp.mon() + 9, pg_temp.mon() + 9, 'first', 0.5)
  returning id, start_date, half)
insert into public.request_days (request_id, day, portion, half)
select id, start_date, case when half is null then 1 else 0.5 end, half from r;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005b3","role":"authenticated"}', true);
do $$
declare v_id uuid;
begin
  -- Mon–Wed: 3 days, pending; the manager is notified.
  v_id := public.submit_wfh(pg_temp.mon(), pg_temp.mon() + 2, null, 'Plumber visits');
  if (select days from public.requests where id = v_id) <> 3 then raise exception 'CHECK FAILED: WFH day count'; end if;
  perform set_config('s5.req1', v_id::text, true);

  -- Thursday: the limit is 3 and 3 are pending → refused with the month named (AC-M3-07).
  begin
    perform public.submit_wfh(pg_temp.mon() + 3, pg_temp.mon() + 3, null, 'More');
    raise exception 'CHECK FAILED: WFH over the monthly limit accepted';
  exception when raise_exception then
    if sqlerrm like 'CHECK FAILED%' then raise; end if;
    if sqlerrm not like 'You have 0 WFH days left in %' then raise exception 'CHECK FAILED: limit message was: %', sqlerrm; end if;
  end;

  -- Full-day leave that day → WFH refused (AC-M3-04).
  begin
    perform public.submit_wfh(pg_temp.mon() + 8, pg_temp.mon() + 8, null, 'Clash');
    raise exception 'CHECK FAILED: WFH on a full leave day accepted';
  exception when raise_exception then
    if sqlerrm like 'CHECK FAILED%' then raise; end if;
  end;

  -- Past dates refused.
  begin
    perform public.submit_wfh(public.ist_today() - 1, public.ist_today() - 1, null, 'Late');
    raise exception 'CHECK FAILED: WFH in the past accepted';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if;
  end;

  -- The helpers stay internal.
  begin
    perform public.has_approved_wfh(public.me(), public.ist_today());
    raise exception 'CHECK FAILED: has_approved_wfh callable directly';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Raise the limit; half-day leave (first half) + half-day WFH (second half) on the same date is allowed.
reset role;
update public.company_settings set wfh_days_per_month = 10;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005b3","role":"authenticated"}', true);
do $$
declare v_id uuid;
begin
  v_id := public.submit_wfh(pg_temp.mon() + 9, pg_temp.mon() + 9, 'second', 'Afternoon from home');
  if (select days from public.requests where id = v_id) <> 0.5 then raise exception 'CHECK FAILED: half-day WFH'; end if;
  begin
    perform public.submit_wfh(pg_temp.mon() + 9, pg_temp.mon() + 9, 'first', 'Same half as the leave');
    raise exception 'CHECK FAILED: WFH on the same half as leave accepted';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if;
  end;
end $$;

-- Routing is the S4 engine: the peer can't decide, the lead can; no balance involved.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005b4","role":"authenticated"}', true);
do $$
begin
  begin
    perform public.decide_request(current_setting('s5.req1')::uuid, true, null);
    raise exception 'CHECK FAILED: peer approved WFH';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if;
  end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005b2","role":"authenticated"}', true);
do $$
begin
  if not exists (select 1 from public.approval_inbox('mine') where id = current_setting('s5.req1')::uuid and kind = 'wfh') then
    raise exception 'CHECK FAILED: WFH missing from the manager''s inbox';
  end if;
  if public.decide_request(current_setting('s5.req1')::uuid, true, null) <> 'approved' then raise exception 'CHECK FAILED: approve WFH'; end if;
end $$;

-- Remote check-in (AC-M1-09 / AC-M3-03): approved WFH today → allowed anywhere, tagged wfh.
-- Pending WFH today → refused as outside.
reset role;
with r as (
  insert into public.requests (kind, requester_id, status, reason, start_date, end_date, days)
  values ('wfh', '00000000-0000-0000-0000-0000000005a3', 'approved', 'Today', public.ist_today(), public.ist_today(), 1),
         ('wfh', '00000000-0000-0000-0000-0000000005a4', 'pending',  'Today', public.ist_today(), public.ist_today(), 1)
  returning id)
insert into public.request_days (request_id, day, portion) select id, public.ist_today(), 1 from r;
set local role authenticated;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005b3","role":"authenticated"}', true);
do $$
declare r jsonb;
begin
  r := public.check_in(30.0, 40.0, 900);
  if not (r->>'ok')::boolean or r->>'code' <> 'wfh' then raise exception 'CHECK FAILED: approved WFH remote check-in: %', r; end if;
  if (select mode from public.attendance_sessions where employee_id = public.me() and status = 'open') <> 'wfh' then
    raise exception 'CHECK FAILED: session not tagged wfh';
  end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005b4","role":"authenticated"}', true);
do $$
declare r jsonb;
begin
  r := public.check_in(30.0, 40.0, 20);
  if (r->>'ok')::boolean then raise exception 'CHECK FAILED: pending WFH allowed remote check-in: %', r; end if;
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
