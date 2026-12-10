-- S1 checks: offices (AC-M1-13, AC-M1-18 data) and consent (AC-M1-04). Rolled back.
begin;

-- Only one active super-admin may exist (0010): step the real one aside for this
-- rolled-back test so the test can create its own.
update public.employees set active = false where role = 'super_admin' and email not like '%@example.test';


insert into public.employees (id, email, full_name, role) values
  ('00000000-0000-0000-0000-0000000001a1', 's1-boss@example.test', 'S1 Boss', 'super_admin'),
  ('00000000-0000-0000-0000-0000000001a2', 's1-hr@example.test',   'S1 HR',   'admin'),
  ('00000000-0000-0000-0000-0000000001a3', 's1-lead@example.test', 'S1 Lead', 'manager'),
  ('00000000-0000-0000-0000-0000000001a4', 's1-dev@example.test',  'S1 Dev',  'employee');
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000001b1', 's1-boss@example.test'),
  ('00000000-0000-0000-0000-0000000001b2', 's1-hr@example.test'),
  ('00000000-0000-0000-0000-0000000001b3', 's1-lead@example.test'),
  ('00000000-0000-0000-0000-0000000001b4', 's1-dev@example.test');

set local role authenticated;

-- Super-admin manages offices.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000001b1","role":"authenticated"}', true);
do $$
declare n int;
begin
  insert into public.offices (id, name, latitude, longitude, radius_m)
  values ('00000000-0000-0000-0000-0000000001f1', 'S1 Pune', 18.5204, 73.8567, 150);
  update public.offices set radius_m = 200 where id = '00000000-0000-0000-0000-0000000001f1';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'CHECK FAILED: super-admin could not edit an office'; end if;
  insert into public.offices (name, latitude, longitude) values ('S1 Mumbai', 19.0760, 72.8777);

  begin
    insert into public.offices (name, latitude, longitude, radius_m) values ('Tiny', 18.5, 73.8, 10);
    raise exception 'CHECK FAILED: radius 10 m accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.offices (name, latitude, longitude) values ('   ', 18.5, 73.8);
    raise exception 'CHECK FAILED: blank office name accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.offices (name, latitude, longitude) values ('Nowhere', 95, 73.8);
    raise exception 'CHECK FAILED: latitude 95 accepted';
  exception when check_violation then null;
  end;
end $$;

-- Admin, manager and employee can read offices but never change them.
do $$
declare
  sub text;
  n int;
begin
  foreach sub in array array['00000000-0000-0000-0000-0000000001b2', '00000000-0000-0000-0000-0000000001b3', '00000000-0000-0000-0000-0000000001b4'] loop
    perform set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated')::text, true);
    select count(*) into n from public.offices where name like 'S1 %';
    if n <> 2 then raise exception 'CHECK FAILED: % should read both offices (saw %)', sub, n; end if;
    update public.offices set radius_m = 5000 where name = 'S1 Pune';
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'CHECK FAILED: % edited an office', sub; end if;
    delete from public.offices where name = 'S1 Pune';
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'CHECK FAILED: % deleted an office', sub; end if;
    begin
      insert into public.offices (name, latitude, longitude) values ('Sneaky', 18.5, 73.8);
      raise exception 'CHECK FAILED: % created an office', sub;
    exception when insufficient_privilege then null;
    end;
  end loop;
end $$;

-- Consent: an employee sets and withdraws only their own; first time is kept.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000001b4","role":"authenticated"}', true);
do $$
declare
  first_at timestamptz;
  again_at timestamptz;
  n int;
begin
  first_at := public.give_location_consent();
  if first_at is null then raise exception 'CHECK FAILED: consent not recorded'; end if;
  again_at := public.give_location_consent();
  if again_at <> first_at then raise exception 'CHECK FAILED: giving consent twice changed the timestamp'; end if;

  update public.employees set location_consent_at = now() where email = 's1-lead@example.test';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'CHECK FAILED: employee set consent for someone else'; end if;

  perform public.withdraw_location_consent();
  if (select location_consent_at from public.employees where email = 's1-dev@example.test') is not null then
    raise exception 'CHECK FAILED: consent not withdrawn';
  end if;
  if (select count(*) from public.audit_log where entity_id = '00000000-0000-0000-0000-0000000001a4') = 0 then
    null; -- employees can't read audit_log (RLS); checked as admin below
  end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000001b2","role":"authenticated"}', true);
do $$
begin
  if (select count(*) from public.audit_log where entity = 'employees' and entity_id = '00000000-0000-0000-0000-0000000001a4' and action = 'update') < 2 then
    raise exception 'CHECK FAILED: consent changes are not in the audit log';
  end if;
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
