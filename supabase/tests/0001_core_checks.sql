-- Role and RLS checks for step 1. Paste into the Supabase SQL editor and run.
-- Everything happens inside a transaction that is rolled back, so no data is kept.
-- Success = "ALL CHECKS PASSED" notice; any failure raises an exception naming the check.

begin;

-- Only one active super-admin may exist (0010): step the real one aside for this
-- rolled-back test so the test can create its own.
update public.employees set active = false where role = 'super_admin' and email not like '%@example.test';


-- Throwaway org: boss -> lead -> dev, plus an HR admin.
insert into public.employees (id, email, full_name, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'test-boss@example.test', 'Test Boss', 'super_admin'),
  ('00000000-0000-0000-0000-0000000000a2', 'test-hr@example.test',   'Test HR',   'admin'),
  ('00000000-0000-0000-0000-0000000000a3', 'test-lead@example.test', 'Test Lead', 'manager'),
  ('00000000-0000-0000-0000-0000000000a4', 'test-dev@example.test',  'Test Dev',  'employee');
update public.employees set manager_id = '00000000-0000-0000-0000-0000000000a1' where id = '00000000-0000-0000-0000-0000000000a3';
update public.employees set manager_id = '00000000-0000-0000-0000-0000000000a3' where id = '00000000-0000-0000-0000-0000000000a4';

-- Creating auth users links them to employee rows via the trigger.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000b1', 'test-boss@example.test'),
  ('00000000-0000-0000-0000-0000000000b2', 'test-hr@example.test'),
  ('00000000-0000-0000-0000-0000000000b3', 'test-lead@example.test'),
  ('00000000-0000-0000-0000-0000000000b4', 'test-dev@example.test');

do $$
begin
  if (select auth_user_id from public.employees where email = 'test-dev@example.test') is distinct from '00000000-0000-0000-0000-0000000000b4' then
    raise exception 'CHECK FAILED: auth user not linked to employee';
  end if;
  if not public.is_in_chain('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a4') then
    raise exception 'CHECK FAILED: boss should be in dev''s chain (indirect)';
  end if;
  if public.is_in_chain('00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-0000000000a3') then
    raise exception 'CHECK FAILED: dev must not be in lead''s chain';
  end if;
  begin
    insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000b9', 'stranger@example.test');
    raise exception 'CHECK FAILED: unregistered email was allowed to sign up';
  exception when others then
    if sqlerrm like 'CHECK FAILED%' then raise; end if;
  end;
end $$;

-- Act as the employee (dev).
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b4","role":"authenticated"}', true);
do $$
declare n int;
begin
  if public.my_role() <> 'employee' then raise exception 'CHECK FAILED: my_role for dev'; end if;
  select count(*) into n from public.employees where email like 'test-%';
  if n <> 4 then raise exception 'CHECK FAILED: employee should see the directory (saw %)', n; end if;
  update public.employees set role = 'admin' where email = 'test-dev@example.test';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'CHECK FAILED: employee promoted themselves'; end if;
  begin
    insert into public.offices (name, latitude, longitude) values ('Fake', 18.5, 73.8);
    raise exception 'CHECK FAILED: employee created an office';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Act as HR admin.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
do $$
declare n int;
begin
  update public.employees set designation = 'Senior Dev' where email = 'test-dev@example.test';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'CHECK FAILED: admin could not edit an employee'; end if;
  begin
    update public.employees set role = 'super_admin' where email = 'test-dev@example.test';
    raise exception 'CHECK FAILED: admin granted super_admin';
  exception when raise_exception then
    if sqlerrm like 'CHECK FAILED%' then raise; end if;
  end;
  begin
    insert into public.offices (name, latitude, longitude) values ('Fake', 18.5, 73.8);
    raise exception 'CHECK FAILED: admin created an office (super-admin only)';
  exception when insufficient_privilege then null;
  end;
  select count(*) into n from public.audit_log where entity = 'employees';
  if n = 0 then raise exception 'CHECK FAILED: admin cannot read audit log'; end if;
end $$;

-- Act as super-admin.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
do $$
begin
  insert into public.offices (name, latitude, longitude, radius_m) values ('Test office', 18.52, 73.85, 150);
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
