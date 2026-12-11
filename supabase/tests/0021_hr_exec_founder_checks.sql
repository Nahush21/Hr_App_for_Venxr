-- HR exec and founder checks: who regularises whom, routing, founder access, role guard
-- (AC-M1-24…28). Rolled back.
begin;

update public.company_settings set regularisations_per_month = null;

insert into public.employees (id, email, full_name, role, manager_id) values
  ('00000000-0000-0000-0000-0000000021a1', 'hx-hr@example.test',    'HX HR',    'admin',    null),
  ('00000000-0000-0000-0000-0000000021a2', 'hx-hr2@example.test',   'HX HRtwo', 'admin',    null),
  ('00000000-0000-0000-0000-0000000021a3', 'hx-exec@example.test',  'HX Exec',  'hr_exec',  '00000000-0000-0000-0000-0000000021a1'),
  ('00000000-0000-0000-0000-0000000021a4', 'hx-exec2@example.test', 'HX Exectwo', 'hr_exec', '00000000-0000-0000-0000-0000000021a1'),
  ('00000000-0000-0000-0000-0000000021a5', 'hx-found@example.test', 'HX Founder', 'manager', null);
insert into public.employees (id, email, full_name, role, manager_id) values
  ('00000000-0000-0000-0000-0000000021a6', 'hx-dev@example.test',   'HX Dev',   'employee', '00000000-0000-0000-0000-0000000021a5');
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000021b1', 'hx-hr@example.test'),
  ('00000000-0000-0000-0000-0000000021b2', 'hx-hr2@example.test'),
  ('00000000-0000-0000-0000-0000000021b3', 'hx-exec@example.test'),
  ('00000000-0000-0000-0000-0000000021b4', 'hx-exec2@example.test'),
  ('00000000-0000-0000-0000-0000000021b5', 'hx-found@example.test'),
  ('00000000-0000-0000-0000-0000000021b6', 'hx-dev@example.test');

-- The real founder (if any) steps aside for the test one; only one founder can exist.
update public.employees set is_founder = false where is_founder;
update public.employees set is_founder = true where id = '00000000-0000-0000-0000-0000000021a5';
do $$
begin
  begin
    update public.employees set is_founder = true where id = '00000000-0000-0000-0000-0000000021a6';
    raise exception 'CHECK FAILED: two founders';
  exception when unique_violation then null; end;
end $$;

-- The rule itself (AC-M1-24): HR → super-admin/founder; HR exec → HR/super-admin; others → HR/HR exec/super-admin.
do $$
declare
  hr  uuid := '00000000-0000-0000-0000-0000000021a1';
  hr2 uuid := '00000000-0000-0000-0000-0000000021a2';
  ex  uuid := '00000000-0000-0000-0000-0000000021a3';
  ex2 uuid := '00000000-0000-0000-0000-0000000021a4';
  fo  uuid := '00000000-0000-0000-0000-0000000021a5';
  dev uuid := '00000000-0000-0000-0000-0000000021a6';
  sa  uuid := (select id from public.employees where role = 'super_admin' and active limit 1);
  c   record;
begin
  for c in select * from (values
      (fo,  hr,  true),  (hr2, hr,  false), (ex,  hr,  false),
      (hr,  ex,  true),  (ex2, ex,  false), (fo,  ex,  false),
      (hr,  dev, true),  (ex,  dev, true),  (fo,  dev, false),
      (hr,  fo,  true),  (ex,  fo,  true),
      (hr,  hr,  false)) as t(actor, target, expected)
  loop
    if public.can_regularise_for(c.actor, c.target) is distinct from c.expected then
      raise exception 'CHECK FAILED: can_regularise_for(%, %) should be %',
        (select full_name from public.employees where id = c.actor), (select full_name from public.employees where id = c.target), c.expected;
    end if;
  end loop;
  if sa is not null and not (public.can_regularise_for(sa, hr) and public.can_regularise_for(sa, ex) and public.can_regularise_for(sa, dev)) then
    raise exception 'CHECK FAILED: the super-admin should regularise HR, HR execs and employees';
  end if;
end $$;

set local role authenticated;

-- HR exec has HR's rights (AC-M1-25).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000021b3","role":"authenticated"}', true);
do $$
begin
  if not public.is_admin() then raise exception 'CHECK FAILED: HR exec is not treated as HR'; end if;
  if not exists (select 1 from public.employees where id = '00000000-0000-0000-0000-0000000021a6') then
    raise exception 'CHECK FAILED: HR exec cannot read employees';
  end if;
end $$;

-- HR sends a regularisation: only the founder (and super-admin) get it (AC-M1-26).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000021b1","role":"authenticated"}', true);
select set_config('hx.hr_req', public.submit_regularisation(public.ist_today() - 1, '09:30', '18:00', 'Forgot to check out')::text, true);
-- The HR exec sends one: HR gets it, the other HR exec doesn't.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000021b3","role":"authenticated"}', true);
select set_config('hx.ex_req', public.submit_regularisation(public.ist_today() - 1, '09:30', '18:00', 'Phone died')::text, true);

reset role;
do $$
declare
  hr_req uuid := current_setting('hx.hr_req')::uuid;
  ex_req uuid := current_setting('hx.ex_req')::uuid;
  who    text;
begin
  select string_agg(e.full_name, ', ' order by e.full_name) into who
    from public.notifications n join public.employees e on e.id = n.recipient_id
   where n.request_id = hr_req and e.email like 'hx-%';
  if who is distinct from 'HX Founder' then raise exception 'CHECK FAILED: HR''s request went to %', who; end if;

  select string_agg(e.full_name, ', ' order by e.full_name) into who
    from public.notifications n join public.employees e on e.id = n.recipient_id
   where n.request_id = ex_req and e.email like 'hx-%';
  if who is distinct from 'HX HR, HX HRtwo' then raise exception 'CHECK FAILED: the HR exec''s request went to %', who; end if;
end $$;
set local role authenticated;

-- Another HR and the HR exec can't decide HR's request.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000021b2","role":"authenticated"}', true);
do $$
begin
  if public.can_decide(current_setting('hx.hr_req')::uuid) then raise exception 'CHECK FAILED: HR can decide another HR''s regularisation'; end if;
  begin perform public.decide_request(current_setting('hx.hr_req')::uuid, true, null);
        raise exception 'CHECK FAILED: HR approved another HR''s regularisation';
  exception when insufficient_privilege then null; end;
  begin perform public.hr_regularise('00000000-0000-0000-0000-0000000021a1', public.ist_today() - 2, '09:00', '18:00', 'Fix');
        raise exception 'CHECK FAILED: HR corrected another HR';
  exception when insufficient_privilege then if sqlerrm not like 'Only the founder or the super-admin%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
end $$;

-- The second HR exec can't decide the first one's request; HR can.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000021b4","role":"authenticated"}', true);
do $$
begin
  if public.can_decide(current_setting('hx.ex_req')::uuid) then raise exception 'CHECK FAILED: HR exec can decide another HR exec''s regularisation'; end if;
  begin perform public.hr_regularise('00000000-0000-0000-0000-0000000021a3', public.ist_today() - 2, '09:00', '18:00', 'Fix');
        raise exception 'CHECK FAILED: HR exec corrected another HR exec';
  exception when insufficient_privilege then if sqlerrm not like 'Only HR or the super-admin%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  -- ...but can correct an employee (AC-M1-27).
  perform public.hr_regularise('00000000-0000-0000-0000-0000000021a6', public.ist_today() - 2, '09:00', '18:00', 'Badge log');
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000021b1","role":"authenticated"}', true);
do $$
begin
  if not exists (select 1 from public.approval_inbox('mine') where id = current_setting('hx.ex_req')::uuid) then
    raise exception 'CHECK FAILED: HR exec''s request missing from HR''s inbox';
  end if;
  perform public.decide_request(current_setting('hx.ex_req')::uuid, true, null);
end $$;

-- The founder (a manager, not HR) sees HR's request and that day, and decides it (AC-M1-26).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000021b5","role":"authenticated"}', true);
do $$
begin
  if public.is_admin() then raise exception 'CHECK FAILED: founder got HR rights'; end if;
  if not exists (select 1 from public.approval_inbox('mine') where id = current_setting('hx.hr_req')::uuid) then
    raise exception 'CHECK FAILED: HR''s request missing from the founder''s inbox';
  end if;
  if exists (select 1 from public.requests where id = current_setting('hx.ex_req')::uuid) then
    raise exception 'CHECK FAILED: founder can read the HR exec''s request';
  end if;
  perform public.decide_request(current_setting('hx.hr_req')::uuid, true, null);
  if not exists (select 1 from public.attendance_sessions
                  where employee_id = '00000000-0000-0000-0000-0000000021a1' and work_date = public.ist_today() - 1 and status = 'regularised') then
    raise exception 'CHECK FAILED: founder can''t see HR''s regularised day';
  end if;
  perform public.hr_regularise('00000000-0000-0000-0000-0000000021a1', public.ist_today() - 2, '09:00', '18:00', 'Was at the client');
  begin perform public.hr_regularise('00000000-0000-0000-0000-0000000021a3', public.ist_today() - 3, '09:00', '18:00', 'Fix');
        raise exception 'CHECK FAILED: founder corrected an HR exec';
  exception when insufficient_privilege then null; end;
end $$;

-- Only HR admin or the super-admin gives HR exec rights or marks the founder (AC-M1-28; 0030
-- extended it to HR admin, decision-log #44). An HR exec can do neither.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000021b3","role":"authenticated"}', true);
do $$
begin
  begin update public.employees set role = 'hr_exec' where id = '00000000-0000-0000-0000-0000000021a6';
        raise exception 'CHECK FAILED: HR exec made someone an HR exec';
  exception when raise_exception then if sqlerrm not like 'Only HR admin or the super-admin can give or remove HR admin or HR exec%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin update public.employees set is_founder = false where id = '00000000-0000-0000-0000-0000000021a5';
        raise exception 'CHECK FAILED: HR exec changed the founder';
  exception when raise_exception then if sqlerrm not like 'Only HR admin or the super-admin can mark the founder%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
