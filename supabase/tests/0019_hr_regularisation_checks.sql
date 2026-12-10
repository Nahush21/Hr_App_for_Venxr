-- HR regularisation checks: monthly cap, HR-only routing, HR direct correction
-- (AC-M1-19…23). Rolled back.
begin;

update public.company_settings set regularisations_per_month = 1;

insert into public.employees (id, email, full_name, role, manager_id) values
  ('00000000-0000-0000-0000-0000000019a1', 'hrr-lead@example.test', 'HRR Lead', 'manager', null),
  ('00000000-0000-0000-0000-0000000019a2', 'hrr-hr@example.test',   'HRR HR',   'admin',   null);
insert into public.employees (id, email, full_name, role, manager_id, joining_date) values
  ('00000000-0000-0000-0000-0000000019a3', 'hrr-dev@example.test',  'HRR Dev',  'employee', '00000000-0000-0000-0000-0000000019a1', public.ist_today() - 30),
  ('00000000-0000-0000-0000-0000000019a4', 'hrr-new@example.test',  'HRR New',  'employee', '00000000-0000-0000-0000-0000000019a1', public.ist_today() - 2);
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000019b1', 'hrr-lead@example.test'),
  ('00000000-0000-0000-0000-0000000019b2', 'hrr-hr@example.test'),
  ('00000000-0000-0000-0000-0000000019b3', 'hrr-dev@example.test'),
  ('00000000-0000-0000-0000-0000000019b4', 'hrr-new@example.test');

-- d1 and d2 are two past days in the same month, inside the 14-day window.
select set_config('hrr.d1', (case when extract(day from public.ist_today() - 1) = 1
                                  then public.ist_today() - 2 else public.ist_today() - 1 end)::text, true);
select set_config('hrr.d2', (current_setting('hrr.d1')::date - 1)::text, true);

-- d2 has a missed punch that HR will correct.
insert into public.attendance_sessions (employee_id, work_date, mode, check_in_at, status, minutes) values
  ('00000000-0000-0000-0000-0000000019a3', current_setting('hrr.d2')::date, 'office',
   (current_setting('hrr.d2')::date + time '09:15') at time zone 'Asia/Kolkata', 'missed_punch', 0);

set local role authenticated;

-- Employee: the first request in the month goes to HR, the second hits the cap (AC-M1-19, 20).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000019b3","role":"authenticated"}', true);
do $$
declare v_id uuid;
begin
  v_id := public.submit_regularisation(current_setting('hrr.d1')::date, '09:30', '18:00', 'Forgot to check out');
  perform set_config('hrr.req1', v_id::text, true);

  begin perform public.submit_regularisation(current_setting('hrr.d2')::date, '09:30', '18:00', 'Second');
        raise exception 'CHECK FAILED: second regularisation in the month passed the cap of 1';
  exception when raise_exception then if sqlerrm not like 'You''ve used all 1 regularisations for%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
end $$;

-- Cancelled requests free the slot; then the cap applies again.
do $$
begin
  perform public.cancel_request(current_setting('hrr.req1')::uuid);
  perform set_config('hrr.req2',
    public.submit_regularisation(current_setting('hrr.d2')::date, '09:30', '18:00', 'Forgot to check out')::text, true);
end $$;

-- Manager: not notified, not in the inbox, can't decide, can't correct (AC-M1-21).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000019b1","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.notifications where request_id = current_setting('hrr.req2')::uuid) then
    raise exception 'CHECK FAILED: manager was notified about a regularisation';
  end if;
  if public.pending_approval_count() <> 0 then raise exception 'CHECK FAILED: manager has pending approvals'; end if;
  begin perform public.hr_regularise('00000000-0000-0000-0000-0000000019a3', current_setting('hrr.d2')::date, '09:00', '18:00', 'Fix');
        raise exception 'CHECK FAILED: manager corrected attendance';
  exception when insufficient_privilege then null; end;
end $$;

-- HR: notified, sees it in "mine", then corrects the same day directly (AC-M1-22, 23).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000019b2","role":"authenticated"}', true);
do $$
declare
  v_id uuid;
  s    record;
begin
  if not exists (select 1 from public.my_notifications(50)
                  where request_id = current_setting('hrr.req2')::uuid and kind = 'request_submitted') then
    raise exception 'CHECK FAILED: HR was not notified';
  end if;
  if not exists (select 1 from public.approval_inbox('mine') where id = current_setting('hrr.req2')::uuid) then
    raise exception 'CHECK FAILED: regularisation missing from the HR inbox';
  end if;

  -- Refusals, each with its own message.
  begin perform public.hr_regularise('00000000-0000-0000-0000-0000000019a2', current_setting('hrr.d2')::date, '09:00', '18:00', 'Self');
        raise exception 'CHECK FAILED: HR corrected their own day';
  exception when raise_exception then if sqlerrm not like 'You can''t correct your own attendance%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin perform public.hr_regularise('00000000-0000-0000-0000-0000000019a3', public.ist_today(), '09:00', '18:00', 'Today');
        raise exception 'CHECK FAILED: today corrected';
  exception when raise_exception then if sqlerrm not like 'You can correct only past days%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin perform public.hr_regularise('00000000-0000-0000-0000-0000000019a3', public.ist_today() - 15, '09:00', '18:00', 'Old');
        raise exception 'CHECK FAILED: 15 days back corrected';
  exception when raise_exception then if sqlerrm not like 'You can correct only the last 14 days%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin perform public.hr_regularise('00000000-0000-0000-0000-0000000019a4', public.ist_today() - 5, '09:00', '18:00', 'Before joining');
        raise exception 'CHECK FAILED: day before joining corrected';
  exception when raise_exception then if sqlerrm not like 'HRR joined on%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin perform public.hr_regularise('00000000-0000-0000-0000-0000000019a3', current_setting('hrr.d2')::date, '18:00', '09:00', 'Backwards');
        raise exception 'CHECK FAILED: out before in accepted';
  exception when raise_exception then if sqlerrm not like 'Check-out must be after check-in%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;

  v_id := public.hr_regularise('00000000-0000-0000-0000-0000000019a3', current_setting('hrr.d2')::date, '09:15', '18:15', 'Badge log shows 09:15–18:15');
  perform set_config('hrr.fix', v_id::text, true);

  -- The day is one regularised 9-hour session linked to the correction.
  select count(*) as n, min(status::text) as st, sum(minutes) as m, bool_and(request_id = v_id) as linked into s
    from public.attendance_sessions
   where employee_id = '00000000-0000-0000-0000-0000000019a3' and work_date = current_setting('hrr.d2')::date;
  if s.n <> 1 or s.st <> 'regularised' or s.m <> 540 or not s.linked then
    raise exception 'CHECK FAILED: corrected day = % sessions, %, % min, linked %', s.n, s.st, s.m, s.linked;
  end if;

  -- The correction is an approved request filed by HR; the employee's pending one is closed.
  select status::text, created_by, decided_by into s from public.requests where id = v_id;
  if s.status <> 'approved' or s.created_by <> '00000000-0000-0000-0000-0000000019a2' or s.decided_by <> s.created_by then
    raise exception 'CHECK FAILED: correction stored as %', s;
  end if;
  if (select status::text from public.requests where id = current_setting('hrr.req2')::uuid) <> 'cancelled' then
    raise exception 'CHECK FAILED: the pending request for that day was not closed';
  end if;
  if exists (select 1 from public.approval_inbox('all') where id = current_setting('hrr.req2')::uuid) then
    raise exception 'CHECK FAILED: closed request still in the HR inbox';
  end if;
end $$;

-- Employee: told about the correction; HR's correction doesn't use up their cap.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000019b3","role":"authenticated"}', true);
do $$
begin
  if not exists (select 1 from public.my_notifications(50)
                  where request_id = current_setting('hrr.fix')::uuid and kind = 'attendance_corrected') then
    raise exception 'CHECK FAILED: employee was not told about the correction';
  end if;
  perform public.submit_regularisation(current_setting('hrr.d1')::date, '09:30', '18:00', 'Forgot to check out');
end $$;

-- The replaced missed-punch session is kept in the audit log.
reset role;
do $$
begin
  if not exists (select 1 from public.audit_log
                  where entity = 'attendance_sessions' and action = 'delete'
                    and details ->> 'employee_id' = '00000000-0000-0000-0000-0000000019a3'
                    and details ->> 'status' = 'missed_punch') then
    raise exception 'CHECK FAILED: replaced session not in the audit log';
  end if;
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
