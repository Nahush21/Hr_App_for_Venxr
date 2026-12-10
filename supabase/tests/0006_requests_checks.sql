-- S4 checks: leave requests, approval routing, notifications, questions (AC-M2-03…12).
-- Rolled back. Dates are weekdays in the week after next, so the checks pass on any day.
begin;

-- Org: Boss → Lead → Dev and Peer; HR admin; Founder has no manager.
insert into public.employees (id, email, full_name, role, manager_id) values
  ('00000000-0000-0000-0000-0000000004a1', 's4-boss@example.test',    'S4 Boss',    'manager', null),
  ('00000000-0000-0000-0000-0000000004a6', 's4-founder@example.test', 'S4 Founder', 'manager', null),
  ('00000000-0000-0000-0000-0000000004a5', 's4-hr@example.test',      'S4 HR',      'admin',   null);
insert into public.employees (id, email, full_name, role, manager_id) values
  ('00000000-0000-0000-0000-0000000004a2', 's4-lead@example.test', 'S4 Lead', 'manager',  '00000000-0000-0000-0000-0000000004a1');
insert into public.employees (id, email, full_name, role, manager_id) values
  ('00000000-0000-0000-0000-0000000004a3', 's4-dev@example.test',  'S4 Dev',  'employee', '00000000-0000-0000-0000-0000000004a2'),
  ('00000000-0000-0000-0000-0000000004a4', 's4-peer@example.test', 'S4 Peer', 'employee', '00000000-0000-0000-0000-0000000004a2');
insert into auth.users (id, email) select
  ('00000000-0000-0000-0000-0000000004b' || substr(id::text, 36, 1))::uuid, email
  from public.employees where email like 's4-%@example.test';

insert into public.leave_types (id, name, yearly_quota) values ('00000000-0000-0000-0000-0000000004c1', 'S4 Casual', 3);
insert into public.leave_balances (employee_id, leave_type_id, year, entitled)
select e.id, '00000000-0000-0000-0000-0000000004c1', y, 3
  from public.employees e
 cross join (select distinct extract(year from d)::int y
               from (values (public.ist_today()), (public.ist_today() + 21)) v(d)) years
 where e.email like 's4-%@example.test';

-- Monday of the week after next.
create function pg_temp.mon() returns date language sql stable as
  $$ select public.ist_today() + (8 - extract(isodow from public.ist_today())::int) + 7 $$;
grant execute on function pg_temp.mon() to authenticated;

set local role authenticated;

-- ---------------------------------------------------------------- Dev applies
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004b3","role":"authenticated"}', true);
do $$
declare
  v_id uuid;
  n int;
begin
  -- Mon–Tue: 2 days, pending, one row per day, the direct manager is notified.
  v_id := public.submit_leave('00000000-0000-0000-0000-0000000004c1', pg_temp.mon(), pg_temp.mon() + 1, null, 'Family function');
  if (select days from public.requests where id = v_id) <> 2 then raise exception 'CHECK FAILED: day count'; end if;
  if (select count(*) from public.request_days where request_id = v_id) <> 2 then raise exception 'CHECK FAILED: request_days'; end if;
  perform set_config('s4.req1', v_id::text, true);

  -- Fri–Mon over a weekend counts 2 weekdays; with 2 already pending that leaves 1 → refused (AC-M2-04).
  begin
    perform public.submit_leave('00000000-0000-0000-0000-0000000004c1', pg_temp.mon() + 4, pg_temp.mon() + 7, null, 'Trip');
    raise exception 'CHECK FAILED: over-balance request accepted';
  exception when raise_exception then
    if sqlerrm like 'CHECK FAILED%' then raise; end if;
    if sqlerrm not like 'You have 1 day of S4 Casual left%' then raise exception 'CHECK FAILED: balance message was: %', sqlerrm; end if;
  end;

  -- Overlap with the pending request → refused, naming the existing one (AC-M2-05).
  begin
    perform public.submit_leave('00000000-0000-0000-0000-0000000004c1', pg_temp.mon() + 1, pg_temp.mon() + 1, 'first', 'Clash');
    raise exception 'CHECK FAILED: overlapping request accepted';
  exception when raise_exception then
    if sqlerrm like 'CHECK FAILED%' then raise; end if;
    if sqlerrm not like 'You already have leave on%' then raise exception 'CHECK FAILED: overlap message was: %', sqlerrm; end if;
  end;

  -- Half day on Wednesday: 0.5, allowed (1 day left).
  v_id := public.submit_leave('00000000-0000-0000-0000-0000000004c1', pg_temp.mon() + 2, pg_temp.mon() + 2, 'first', 'Doctor');
  if (select days from public.requests where id = v_id) <> 0.5 then raise exception 'CHECK FAILED: half day count'; end if;
  perform set_config('s4.req_half', v_id::text, true);

  -- Weekend-only dates → refused.
  begin
    perform public.submit_leave('00000000-0000-0000-0000-0000000004c1', pg_temp.mon() - 2, pg_temp.mon() - 1, null, 'Weekend');
    raise exception 'CHECK FAILED: weekend-only request accepted';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if;
  end;

  -- Direct writes refused: requests only change through the RPCs.
  begin
    insert into public.requests (kind, requester_id, reason, leave_type_id, start_date, end_date, days)
    values ('leave', public.me(), 'x', '00000000-0000-0000-0000-0000000004c1', pg_temp.mon(), pg_temp.mon(), 1);
    raise exception 'CHECK FAILED: direct insert accepted';
  exception when insufficient_privilege then null;
  end;

  -- The requester can't approve their own request.
  begin
    perform public.decide_request(current_setting('s4.req1')::uuid, true, null);
    raise exception 'CHECK FAILED: self-approval accepted';
  exception when insufficient_privilege then null;
  end;

  -- Cancel the half day while pending → cancelled.
  perform public.cancel_request(current_setting('s4.req_half')::uuid);
  if (select status from public.requests where id = current_setting('s4.req_half')::uuid) <> 'cancelled' then
    raise exception 'CHECK FAILED: cancel pending';
  end if;
end $$;

-- ---------------------------------------------------------------- Lead is notified
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004b2","role":"authenticated"}', true);
do $$
begin
  if not exists (select 1 from public.my_notifications(50) where request_id = current_setting('s4.req1')::uuid and kind = 'request_submitted') then
    raise exception 'CHECK FAILED: manager not notified of the request';
  end if;
  if public.pending_approval_count() <> 1 then raise exception 'CHECK FAILED: pending count = %', public.pending_approval_count(); end if;

  -- The lead asks a question first (request thread).
  perform public.post_request_message(current_setting('s4.req1')::uuid, 'Who covers the client call?');
  if not (select awaiting_reply from public.requests where id = current_setting('s4.req1')::uuid) then
    raise exception 'CHECK FAILED: question did not set awaiting_reply';
  end if;
end $$;

-- ---------------------------------------------------------------- Peer and Boss can't decide
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004b4","role":"authenticated"}', true);
do $$
declare n int;
begin
  select count(*) into n from public.requests where requester_id = '00000000-0000-0000-0000-0000000004a3';
  if n <> 0 then raise exception 'CHECK FAILED: peer can read a colleague''s requests'; end if;
  begin
    perform public.decide_request(current_setting('s4.req1')::uuid, true, null);
    raise exception 'CHECK FAILED: peer approved';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if;
  end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004b1","role":"authenticated"}', true);
do $$
begin
  -- Skip-level while the direct manager is at work: not allowed.
  begin
    perform public.decide_request(current_setting('s4.req1')::uuid, true, null);
    raise exception 'CHECK FAILED: skip-level approved while the direct manager is present';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------------------------------------------------------------- Dev replies; Lead decides
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004b3","role":"authenticated"}', true);
do $$
begin
  if not exists (select 1 from public.my_notifications(50) where kind = 'request_question') then
    raise exception 'CHECK FAILED: requester not told about the question';
  end if;
  perform public.post_request_message(current_setting('s4.req1')::uuid, 'Peer will.');
  if (select awaiting_reply from public.requests where id = current_setting('s4.req1')::uuid) then
    raise exception 'CHECK FAILED: reply did not clear awaiting_reply';
  end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004b2","role":"authenticated"}', true);
do $$
begin
  -- Reject without a comment → refused (AC-M2-06).
  begin
    perform public.decide_request(current_setting('s4.req1')::uuid, false, '  ');
    raise exception 'CHECK FAILED: rejection without comment accepted';
  exception when raise_exception then
    if sqlerrm like 'CHECK FAILED%' then raise; end if;
  end;

  -- Approve → balance used goes 0 → 2.
  perform public.decide_request(current_setting('s4.req1')::uuid, true, null);
  if (select used from public.leave_balances where employee_id = '00000000-0000-0000-0000-0000000004a3'
        and year = extract(year from pg_temp.mon())) <> 2 then
    raise exception 'CHECK FAILED: balance not deducted';
  end if;

  -- A second decision on the same request is refused, so nothing is deducted twice.
  begin
    perform public.decide_request(current_setting('s4.req1')::uuid, true, null);
    raise exception 'CHECK FAILED: approved twice';
  exception when raise_exception then
    if sqlerrm like 'CHECK FAILED%' then raise; end if;
    if sqlerrm not like 'Already approved by S4 Lead%' then raise exception 'CHECK FAILED: second decision message was: %', sqlerrm; end if;
  end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004b3","role":"authenticated"}', true);
do $$
begin
  if not exists (select 1 from public.my_notifications(50) where request_id = current_setting('s4.req1')::uuid and kind = 'request_approved') then
    raise exception 'CHECK FAILED: requester not notified of approval';
  end if;
  -- Approved requests can't be cancelled (AC-M2-12).
  begin
    perform public.cancel_request(current_setting('s4.req1')::uuid);
    raise exception 'CHECK FAILED: approved request cancelled';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if;
  end;
  -- Another request for the skip-level test below.
  perform set_config('s4.req2', public.submit_leave('00000000-0000-0000-0000-0000000004c1', pg_temp.mon() + 3, pg_temp.mon() + 3, null, 'Errand')::text, true);
end $$;

-- ---------------------------------------------------------------- Manager on leave → skip-level decides (AC-M2-08)
reset role;
with r as (
  insert into public.requests (kind, requester_id, status, reason, leave_type_id, start_date, end_date, days)
  values ('leave', '00000000-0000-0000-0000-0000000004a2', 'approved', 'Away', '00000000-0000-0000-0000-0000000004c1',
          public.ist_today(), public.ist_today(), 1)
  returning id)
insert into public.request_days (request_id, day, portion) select id, public.ist_today(), 1 from r;
set local role authenticated;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004b1","role":"authenticated"}', true);
do $$
begin
  if not public.is_routed_to_me(current_setting('s4.req2')::uuid) then
    raise exception 'CHECK FAILED: request not routed to the skip-level manager while the lead is on leave';
  end if;
  perform public.decide_request(current_setting('s4.req2')::uuid, false, 'Lead is away; please move it.');
end $$;

-- ---------------------------------------------------------------- Founder (no manager) → HR decides
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004b6","role":"authenticated"}', true);
do $$
begin
  perform set_config('s4.req3', public.submit_leave('00000000-0000-0000-0000-0000000004c1', pg_temp.mon(), pg_temp.mon(), null, 'Conference')::text, true);
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004b2","role":"authenticated"}', true);
do $$
begin
  begin
    perform public.decide_request(current_setting('s4.req3')::uuid, true, null);
    raise exception 'CHECK FAILED: a non-admin approved the founder''s request';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if;
  end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004b5","role":"authenticated"}', true);
do $$
begin
  if not public.is_routed_to_me(current_setting('s4.req3')::uuid) then raise exception 'CHECK FAILED: founder''s request not routed to HR'; end if;
  if (select count(*) from public.approval_inbox('mine') where id = current_setting('s4.req3')::uuid) <> 1 then
    raise exception 'CHECK FAILED: founder''s request missing from HR inbox';
  end if;
  perform public.decide_request(current_setting('s4.req3')::uuid, true, null);
  -- Notifications are private: HR can't see the requester's notifications.
  if exists (select 1 from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000004a6') then
    raise exception 'CHECK FAILED: notifications visible to someone else';
  end if;
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
