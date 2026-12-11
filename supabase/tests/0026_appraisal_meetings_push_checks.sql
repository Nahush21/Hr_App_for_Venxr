-- Appraisal cycles, 1:1 meetings, private notifications and push subscriptions
-- (AC-M8-01…05, AC-M3-10…12, AC-M2-23…25). Rolled back.
begin;

-- HR, a manager with two reports, and someone in another team.
insert into public.employees (id, email, full_name, role, manager_id, joining_date) values
  ('00000000-0000-0000-0000-0000000026a1', 'ap-hr@example.test',   'AP HR',   'admin',    null, '2020-01-01'),
  ('00000000-0000-0000-0000-0000000026a2', 'ap-mgr@example.test',  'AP Mgr',  'manager',  null, '2020-01-01'),
  ('00000000-0000-0000-0000-0000000026a3', 'ap-dev@example.test',  'AP Dev',  'employee', '00000000-0000-0000-0000-0000000026a2', '2020-01-01'),
  ('00000000-0000-0000-0000-0000000026a4', 'ap-peer@example.test', 'AP Peer', 'employee', '00000000-0000-0000-0000-0000000026a2', '2020-01-01'),
  ('00000000-0000-0000-0000-0000000026a5', 'ap-out@example.test',  'AP Out',  'employee', '00000000-0000-0000-0000-0000000026a1', '2020-01-01');
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-0000000026b' || substr(id::text, 36, 1))::uuid, email
  from public.employees where email like 'ap-%@example.test';

-- This financial year's half, starting fresh.
do $$
declare
  d date := public.ist_today();
  fy integer := case when extract(month from d) >= 4 then extract(year from d)::integer else extract(year from d)::integer - 1 end;
  h text := case when extract(month from d) between 4 and 9 then 'H1' else 'H2' end;
begin
  delete from public.appraisal_cycles where fy_start = fy and half = h;
  perform set_config('ap.fy', fy::text, false);
  perform set_config('ap.half', h, false);
  -- The H1 2026 period is Apr–Sep 2026; H2 runs Oct 2026–Mar 2027.
  if (public.appraisal_period(2026, 'H1')).period_to <> date '2026-09-30'
     or (public.appraisal_period(2026, 'H2')).period_from <> date '2026-10-01'
     or (public.appraisal_period(2026, 'H2')).period_to <> date '2027-03-31' then
    raise exception 'CHECK FAILED: financial-year halves';
  end if;
end $$;

set local role authenticated;

-- Only HR schedules (AC-M8-01).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000026b3","role":"authenticated"}', true);
do $$
begin
  begin perform public.schedule_appraisal_cycle(current_setting('ap.fy')::integer, current_setting('ap.half'), public.ist_today(), public.ist_today() + 7);
        raise exception 'CHECK FAILED: employee scheduled a cycle';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000026b1","role":"authenticated"}', true);
do $$
declare v_id uuid;
begin
  begin perform public.schedule_appraisal_cycle(current_setting('ap.fy')::integer, current_setting('ap.half'), public.ist_today(), public.ist_today() + 45);
        raise exception 'CHECK FAILED: window longer than a month accepted';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if; end;
  v_id := public.schedule_appraisal_cycle(current_setting('ap.fy')::integer, current_setting('ap.half'), public.ist_today(), public.ist_today() + 7, 'Half-year review');
  perform set_config('ap.cycle', v_id::text, false);
end $$;

-- Everyone in the cycle is told and sees the dates (AC-M8-02).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000026b3","role":"authenticated"}', true);
do $$
begin
  if not exists (select 1 from public.my_notifications(50) where kind = 'appraisal_scheduled' and appraisal_cycle_id = current_setting('ap.cycle')::uuid) then
    raise exception 'CHECK FAILED: employee not told about the cycle';
  end if;
  if not exists (select 1 from public.appraisal_cycles where id = current_setting('ap.cycle')::uuid) then
    raise exception 'CHECK FAILED: employee cannot see the cycle';
  end if;
end $$;

-- The manager waits for the self-review; the self-review is final once sent (AC-M8-03).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000026b2","role":"authenticated"}', true);
do $$
begin
  begin perform public.submit_manager_review(current_setting('ap.cycle')::uuid, '00000000-0000-0000-0000-0000000026a3', 3, 'Solid half-year overall.');
        raise exception 'CHECK FAILED: manager rated before the self-review';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if; end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000026b3","role":"authenticated"}', true);
do $$
begin
  perform public.submit_self_review(current_setting('ap.cycle')::uuid, 4, 'Shipped attendance and leave on time.');
  begin perform public.submit_self_review(current_setting('ap.cycle')::uuid, 5, 'Trying to change my answer.');
        raise exception 'CHECK FAILED: self-review edited after submit';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if; end;
  -- Nobody reads reviews directly, and a colleague's appraisal is off limits (AC-M8-04).
  if exists (select 1 from public.appraisals) then raise exception 'CHECK FAILED: appraisals readable directly'; end if;
  begin perform public.appraisal_for(current_setting('ap.cycle')::uuid, '00000000-0000-0000-0000-0000000026a4');
        raise exception 'CHECK FAILED: employee read a colleague''s appraisal';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000026b4","role":"authenticated"}', true);
do $$
begin
  begin perform public.appraisal_for(current_setting('ap.cycle')::uuid, '00000000-0000-0000-0000-0000000026a3');
        raise exception 'CHECK FAILED: peer read the appraisal';
  exception when insufficient_privilege then null; end;
end $$;

-- HR sees progress, not content.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000026b1","role":"authenticated"}', true);
do $$
begin
  if not exists (select 1 from public.appraisal_progress(current_setting('ap.cycle')::uuid)
                  where employee_id = '00000000-0000-0000-0000-0000000026a3' and self_submitted and not manager_submitted) then
    raise exception 'CHECK FAILED: HR progress';
  end if;
  begin perform public.appraisal_for(current_setting('ap.cycle')::uuid, '00000000-0000-0000-0000-0000000026a3');
        raise exception 'CHECK FAILED: HR read the review content';
  exception when insufficient_privilege then null; end;
end $$;

-- The manager is told, sees the team, and reviews.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000026b2","role":"authenticated"}', true);
do $$
begin
  if not exists (select 1 from public.my_notifications(50) where kind = 'appraisal_self_submitted' and actor_id = '00000000-0000-0000-0000-0000000026a3') then
    raise exception 'CHECK FAILED: manager not told about the self-review';
  end if;
  if (select count(*) from public.appraisal_team(current_setting('ap.cycle')::uuid)) <> 2 then
    raise exception 'CHECK FAILED: manager team list';
  end if;
  if (select self_rating from public.appraisal_for(current_setting('ap.cycle')::uuid, '00000000-0000-0000-0000-0000000026a3')) <> 4 then
    raise exception 'CHECK FAILED: manager cannot read the self-review';
  end if;
  perform public.submit_manager_review(current_setting('ap.cycle')::uuid, '00000000-0000-0000-0000-0000000026a3', 3, 'Solid half-year overall.');
end $$;

-- The employee doesn't see the rating until HR closes the cycle (AC-M8-05).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000026b3","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.appraisal_for(current_setting('ap.cycle')::uuid, '00000000-0000-0000-0000-0000000026a3')
              where manager_rating is not null or manager_comment is not null or manager_submitted_at is null) then
    raise exception 'CHECK FAILED: rating visible before close';
  end if;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000026b1","role":"authenticated"}', true);
select public.close_appraisal_cycle(current_setting('ap.cycle')::uuid);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000026b3","role":"authenticated"}', true);
do $$
begin
  if (select manager_rating from public.appraisal_for(current_setting('ap.cycle')::uuid, '00000000-0000-0000-0000-0000000026a3')) is distinct from 3::smallint then
    raise exception 'CHECK FAILED: result hidden after close';
  end if;
end $$;

-- 1:1s: manager ↔ direct report only; accepted ones belong to the two people (AC-M3-10…12).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000026b2","role":"authenticated"}', true);
do $$
declare v_id uuid;
begin
  v_id := public.propose_one_on_one('00000000-0000-0000-0000-0000000026a3', now() + interval '1 day', 30, 'Goals for next half');
  perform set_config('ap.m1', v_id::text, false);
  begin perform public.propose_one_on_one('00000000-0000-0000-0000-0000000026a5', now() + interval '2 days', 30);
        raise exception 'CHECK FAILED: 1:1 with someone outside the team';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000026b4","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.one_on_ones) then raise exception 'CHECK FAILED: peer sees someone else''s 1:1'; end if;
  begin perform public.respond_one_on_one(current_setting('ap.m1')::uuid, true);
        raise exception 'CHECK FAILED: peer answered someone else''s 1:1';
  exception when insufficient_privilege then null; end;
  -- Notifications stay with their recipient.
  if exists (select 1 from public.notifications where recipient_id <> '00000000-0000-0000-0000-0000000026a4') then
    raise exception 'CHECK FAILED: read another person''s notifications';
  end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000026b3","role":"authenticated"}', true);
do $$
declare v_id uuid;
begin
  begin perform public.propose_one_on_one('00000000-0000-0000-0000-0000000026a2', now() + interval '1 day' + interval '10 minutes', 30);
        raise exception 'CHECK FAILED: overlapping 1:1 accepted';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if; end;
  perform public.respond_one_on_one(current_setting('ap.m1')::uuid, true);
  -- And the other way round: the report asks the manager.
  v_id := public.propose_one_on_one('00000000-0000-0000-0000-0000000026a2', now() + interval '3 days', 45, 'Career chat');
  perform set_config('ap.m2', v_id::text, false);
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000026b2","role":"authenticated"}', true);
do $$
begin
  if not exists (select 1 from public.my_notifications(50) where kind = 'meeting_accepted' and meeting_id = current_setting('ap.m1')::uuid) then
    raise exception 'CHECK FAILED: organiser not told about the accept';
  end if;
  perform public.respond_one_on_one(current_setting('ap.m2')::uuid, true);
  if (select count(*) from public.one_on_ones where status = 'accepted') <> 2 then
    raise exception 'CHECK FAILED: both 1:1s on the manager''s calendar';
  end if;
  perform public.cancel_one_on_one(current_setting('ap.m2')::uuid, 'Travelling');
end $$;

-- Birthdays: my team, not the whole company (AC-M2-23).
reset role;
update public.employees set date_of_birth = (public.ist_today() - interval '30 years')::date
 where id in ('00000000-0000-0000-0000-0000000026a2', '00000000-0000-0000-0000-0000000026a5');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000026b3","role":"authenticated"}', true);
do $$
begin
  if not exists (select 1 from public.my_notifications(50) where kind = 'meeting_cancelled' and meeting_id = current_setting('ap.m2')::uuid) then
    raise exception 'CHECK FAILED: cancel not passed on';
  end if;
  perform public.sync_my_notifications();
  if not exists (select 1 from public.my_notifications(50) where kind = 'birthday_today' and actor_id = '00000000-0000-0000-0000-0000000026a2') then
    raise exception 'CHECK FAILED: manager''s birthday missing';
  end if;
  if exists (select 1 from public.my_notifications(50) where kind = 'birthday_today' and actor_id = '00000000-0000-0000-0000-0000000026a5') then
    raise exception 'CHECK FAILED: birthday from another team';
  end if;
  perform public.save_push_subscription('https://push.example.test/device-1', 'key', 'auth', 'test');
end $$;

-- A shared device follows whoever signed in last (AC-M2-25).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000026b4","role":"authenticated"}', true);
do $$
begin
  perform public.save_push_subscription('https://push.example.test/device-1', 'key2', 'auth2', 'test');
  if not exists (select 1 from public.push_subscriptions where endpoint = 'https://push.example.test/device-1') then
    raise exception 'CHECK FAILED: device not moved to the new user';
  end if;
  begin perform public.claim_push(gen_random_uuid());
        raise exception 'CHECK FAILED: user can claim pushes';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000026b3","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.push_subscriptions) then raise exception 'CHECK FAILED: old user still gets the device''s pop-ups'; end if;
end $$;

-- Delivery claims a notification once (AC-M2-24).
reset role;
do $$
declare v_id uuid;
begin
  select id into v_id from public.notifications
   where recipient_id = '00000000-0000-0000-0000-0000000026a3' and kind = 'meeting_cancelled';
  if (select count(*) from public.claim_push(v_id)) <> 1 then raise exception 'CHECK FAILED: first claim'; end if;
  if (select count(*) from public.claim_push(v_id)) <> 0 then raise exception 'CHECK FAILED: pushed twice'; end if;
  -- my_notifications with an id never returns another person's notification.
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000026b4","role":"authenticated"}', true);
  if exists (select 1 from public.my_notifications(1, v_id)) then raise exception 'CHECK FAILED: opened someone else''s notification'; end if;
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
