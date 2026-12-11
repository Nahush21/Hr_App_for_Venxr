-- Who grants or removes HR-admin rights: the super-admin and, since 0030 (decision-log #44), HR admin too.
-- The super-admin account stays the super-admin's alone. Rolled back.
begin;
-- Only one active super-admin may exist (0010): step the real one aside for this test.
update public.employees set active = false where role = 'super_admin' and email not like '%@example.test';

insert into public.employees (id, email, full_name, role) values
  ('00000000-0000-0000-0000-0000000015a1', 'rg-sa@example.test',  'RG SA',  'super_admin'),
  ('00000000-0000-0000-0000-0000000015a2', 'rg-hr@example.test',  'RG HR',  'admin'),
  ('00000000-0000-0000-0000-0000000015a3', 'rg-hr2@example.test', 'RG HR2', 'admin'),
  ('00000000-0000-0000-0000-0000000015a4', 'rg-dev@example.test', 'RG Dev', 'employee');
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-0000000015b' || substr(id::text, 36, 1))::uuid, email
  from public.employees where email like 'rg-%@example.test';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000015b2","role":"authenticated"}', true);
do $$
begin
  -- HR may make someone a manager and back.
  update public.employees set role = 'manager' where id = '00000000-0000-0000-0000-0000000015a4';
  update public.employees set role = 'employee' where id = '00000000-0000-0000-0000-0000000015a4';
  -- HR may grant HR-admin, remove it from a colleague, and create an admin (0030).
  update public.employees set role = 'admin' where id = '00000000-0000-0000-0000-0000000015a4';
  update public.employees set role = 'employee' where id = '00000000-0000-0000-0000-0000000015a4';
  update public.employees set role = 'employee' where id = '00000000-0000-0000-0000-0000000015a3';
  update public.employees set role = 'admin' where id = '00000000-0000-0000-0000-0000000015a3';
  insert into public.employees (email, full_name, role) values ('rg-new@example.test', 'RG New', 'admin');
  -- HR may not touch the super-admin account.
  begin update public.employees set role = 'admin' where id = '00000000-0000-0000-0000-0000000015a1';
        raise exception 'CHECK FAILED: HR demoted the super-admin';
  exception when raise_exception then if sqlerrm not like 'Only a super-admin can manage super-admin%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  -- Other edits to an admin's record are fine.
  update public.employees set designation = 'HR Lead' where id = '00000000-0000-0000-0000-0000000015a3';
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000015b1","role":"authenticated"}', true);
do $$
begin
  update public.employees set role = 'admin' where id = '00000000-0000-0000-0000-0000000015a4';
  update public.employees set role = 'employee' where id = '00000000-0000-0000-0000-0000000015a3';
  raise notice 'ALL CHECKS PASSED';
end $$;
rollback;
