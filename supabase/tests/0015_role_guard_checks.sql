-- Only the super-admin grants or removes HR-admin rights; HR can set employee/manager. Rolled back.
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
  -- HR may not grant HR-admin, remove it from a colleague, or create an admin.
  begin update public.employees set role = 'admin' where id = '00000000-0000-0000-0000-0000000015a4';
        raise exception 'CHECK FAILED: HR granted admin';
  exception when raise_exception then if sqlerrm not like 'Only the super-admin can give or remove HR admin%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin update public.employees set role = 'employee' where id = '00000000-0000-0000-0000-0000000015a3';
        raise exception 'CHECK FAILED: HR removed admin';
  exception when raise_exception then if sqlerrm not like 'Only the super-admin%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin insert into public.employees (email, full_name, role) values ('rg-new@example.test', 'RG New', 'admin');
        raise exception 'CHECK FAILED: HR created an admin';
  exception when raise_exception then if sqlerrm not like 'Only the super-admin%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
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
