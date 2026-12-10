-- S6 checks: regularisation (AC-M1-15, 16, 17; HR decides since 0019). Rolled back.
begin;

-- The monthly cap has its own checks in 0019; switch it off here.
update public.company_settings set regularisations_per_month = null;

insert into public.employees (id, email, full_name, role, manager_id) values
  ('00000000-0000-0000-0000-0000000006a2', 's6-lead@example.test', 'S6 Lead', 'manager', null),
  ('00000000-0000-0000-0000-0000000006a5', 's6-hr@example.test',   'S6 HR',   'admin',   null);
insert into public.employees (id, email, full_name, role, manager_id) values
  ('00000000-0000-0000-0000-0000000006a3', 's6-dev@example.test',  'S6 Dev',  'employee', '00000000-0000-0000-0000-0000000006a2'),
  ('00000000-0000-0000-0000-0000000006a4', 's6-peer@example.test', 'S6 Peer', 'employee', '00000000-0000-0000-0000-0000000006a2');
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000006b2', 's6-lead@example.test'),
  ('00000000-0000-0000-0000-0000000006b3', 's6-dev@example.test'),
  ('00000000-0000-0000-0000-0000000006b4', 's6-peer@example.test'),
  ('00000000-0000-0000-0000-0000000006b5', 's6-hr@example.test');
insert into public.leave_types (id, name, yearly_quota) values ('00000000-0000-0000-0000-0000000006c1', 'S6 Casual', 10);

-- Yesterday: a missed punch. Two days ago: a closed 100-minute session. Three days ago: approved leave.
insert into public.attendance_sessions (employee_id, work_date, mode, check_in_at, status, minutes) values
  ('00000000-0000-0000-0000-0000000006a3', public.ist_today() - 1, 'office', now() - interval '30 hours', 'missed_punch', 0);
insert into public.attendance_sessions (employee_id, work_date, mode, check_in_at, check_out_at, status, minutes) values
  ('00000000-0000-0000-0000-0000000006a3', public.ist_today() - 2, 'office', now() - interval '50 hours',
   now() - interval '50 hours' + interval '100 minutes', 'closed', 100);
with r as (
  insert into public.requests (kind, requester_id, status, reason, leave_type_id, start_date, end_date, days)
  values ('leave', '00000000-0000-0000-0000-0000000006a3', 'approved', 'Away', '00000000-0000-0000-0000-0000000006c1',
          public.ist_today() - 3, public.ist_today() - 3, 1)
  returning id)
insert into public.request_days (request_id, day, portion) select id, public.ist_today() - 3, 1 from r;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000006b3","role":"authenticated"}', true);
do $$
declare v_id uuid;
begin
  v_id := public.submit_regularisation(public.ist_today() - 1, '09:30', '18:00', 'Forgot to check out');
  perform set_config('s6.req1', v_id::text, true);
  perform set_config('s6.req2', public.submit_regularisation(public.ist_today() - 2, '10:00', '17:00', 'Checked in late')::text, true);

  -- Refused cases (AC-M1-16), each with its own message.
  begin perform public.submit_regularisation(public.ist_today() - 1, '09:00', '17:00', 'Again');
        raise exception 'CHECK FAILED: second pending regularisation for the same date';
  exception when raise_exception then if sqlerrm not like 'You already have a pending regularisation%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin perform public.submit_regularisation(public.ist_today(), '09:00', '17:00', 'Today');
        raise exception 'CHECK FAILED: today accepted';
  exception when raise_exception then if sqlerrm not like 'You can regularise only past days%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin perform public.submit_regularisation(public.ist_today() + 2, '09:00', '17:00', 'Future');
        raise exception 'CHECK FAILED: future accepted';
  exception when raise_exception then if sqlerrm not like 'You can regularise only past days%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin perform public.submit_regularisation(public.ist_today() - 15, '09:00', '17:00', 'Old');
        raise exception 'CHECK FAILED: 15 days back accepted';
  exception when raise_exception then if sqlerrm not like 'You can regularise only the last 14 days%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin perform public.submit_regularisation(public.ist_today() - 4, '18:00', '09:00', 'Backwards');
        raise exception 'CHECK FAILED: out before in accepted';
  exception when raise_exception then if sqlerrm not like 'Check-out must be after check-in%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin perform public.submit_regularisation(public.ist_today() - 3, '09:00', '17:00', 'On leave');
        raise exception 'CHECK FAILED: leave day accepted';
  exception when raise_exception then if sqlerrm not like 'You were on approved leave%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000006b4","role":"authenticated"}', true);
do $$
begin
  begin
    perform public.decide_request(current_setting('s6.req1')::uuid, true, null);
    raise exception 'CHECK FAILED: peer approved a regularisation';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if;
  end;
end $$;

-- The lead (direct manager) no longer sees or decides regularisations.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000006b2","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.approval_inbox('all') where kind = 'regularisation') then
    raise exception 'CHECK FAILED: manager sees a regularisation in the inbox';
  end if;
  begin
    perform public.decide_request(current_setting('s6.req1')::uuid, true, null);
    raise exception 'CHECK FAILED: manager approved a regularisation';
  exception when raise_exception or insufficient_privilege then if sqlerrm like 'CHECK FAILED%' then raise; end if;
  end;
end $$;

-- HR approves yesterday (sessions replaced, 8:30 = 510 minutes) and rejects two days ago (unchanged).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000006b5","role":"authenticated"}', true);
do $$
declare s record;
begin
  if (select count(*) from public.approval_inbox('all')
       where kind = 'regularisation' and requester_id = '00000000-0000-0000-0000-0000000006a3') <> 2 then
    raise exception 'CHECK FAILED: regularisations missing from the HR inbox';
  end if;
  perform public.decide_request(current_setting('s6.req1')::uuid, true, null);
  perform public.decide_request(current_setting('s6.req2')::uuid, false, 'Your badge log shows 11:00.');

  select count(*) as n, min(status::text) as st, sum(minutes) as m, bool_and(request_id = current_setting('s6.req1')::uuid) as linked into s
    from public.attendance_sessions where employee_id = '00000000-0000-0000-0000-0000000006a3' and work_date = public.ist_today() - 1;
  if s.n <> 1 or s.st <> 'regularised' or s.m <> 510 or not s.linked then
    raise exception 'CHECK FAILED: approved day = % sessions, %, % min, linked %', s.n, s.st, s.m, s.linked;
  end if;

  select count(*) as n, sum(minutes) as m into s
    from public.attendance_sessions where employee_id = '00000000-0000-0000-0000-0000000006a3' and work_date = public.ist_today() - 2;
  if s.n <> 1 or s.m <> 100 then raise exception 'CHECK FAILED: rejected day changed (% sessions, % min)', s.n, s.m; end if;
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
