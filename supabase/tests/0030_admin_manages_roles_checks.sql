-- HR admin manages employees as the super-admin does: roles, HR rights, founder (decision-log #44).
-- Still refused: touching the super-admin account, and HR exec granting HR rights. Rolled back.
begin;
update public.employees set is_founder = false where is_founder;

insert into public.employees (id, email, full_name, role) values
  ('00000000-0000-0000-0000-0000000030a1', 'am-hr@example.test',   'AM HR',   'admin'),
  ('00000000-0000-0000-0000-0000000030a2', 'am-hr2@example.test',  'AM HR2',  'admin'),
  ('00000000-0000-0000-0000-0000000030a3', 'am-exec@example.test', 'AM Exec', 'hr_exec'),
  ('00000000-0000-0000-0000-0000000030a4', 'am-dev@example.test',  'AM Dev',  'employee'),
  ('00000000-0000-0000-0000-0000000030a5', 'am-mgr@example.test',  'AM Mgr',  'manager'),
  ('00000000-0000-0000-0000-0000000030a6', 'am-dev2@example.test', 'AM Dev2', 'employee');
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-0000000030b' || substr(id::text, 36, 1))::uuid, email
  from public.employees where email like 'am-%@example.test';

set local role authenticated;

-- HR admin: everything the super-admin can do with employees.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000030b1","role":"authenticated"}', true);
do $$
declare n int;
begin
  update public.employees set role = 'admin'    where id = '00000000-0000-0000-0000-0000000030a4';
  update public.employees set role = 'hr_exec'  where id = '00000000-0000-0000-0000-0000000030a5';
  update public.employees set role = 'employee' where id = '00000000-0000-0000-0000-0000000030a2';
  insert into public.employees (email, full_name, role) values ('am-new@example.test', 'AM New', 'admin');
  update public.employees set is_founder = true  where id = '00000000-0000-0000-0000-0000000030a2';
  update public.employees set is_founder = false where id = '00000000-0000-0000-0000-0000000030a2';
  update public.employees set active = false where id = '00000000-0000-0000-0000-0000000030a4';
  select count(*) into n from public.employees where
       (id = '00000000-0000-0000-0000-0000000030a4' and role = 'admin' and not active)
    or (id = '00000000-0000-0000-0000-0000000030a5' and role::text = 'hr_exec')
    or (id = '00000000-0000-0000-0000-0000000030a2' and role = 'employee' and not is_founder)
    or (email = 'am-new@example.test' and role = 'admin');
  if n <> 4 then raise exception 'CHECK FAILED: HR admin changes did not all apply (% of 4)', n; end if;

  -- Still the super-admin's alone: the super-admin account, and the login link.
  begin insert into public.employees (email, full_name, role) values ('am-sa@example.test', 'AM SA', 'super_admin');
        raise exception 'CHECK FAILED: HR admin created a super-admin';
  exception when raise_exception then if sqlerrm not like 'Only a super-admin can manage super-admin%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin update public.employees set designation = 'x' where role = 'super_admin';
        get diagnostics n = row_count;
        if n > 0 then raise exception 'CHECK FAILED: HR admin edited the super-admin account'; end if;
  exception when raise_exception then if sqlerrm not like 'Only a super-admin can manage super-admin%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin update public.employees set auth_user_id = null where id = '00000000-0000-0000-0000-0000000030a5';
        raise exception 'CHECK FAILED: HR admin changed a login link';
  exception when raise_exception then if sqlerrm not like 'auth_user_id is managed%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
end $$;

-- HR exec: unchanged, employee/manager only.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000030b3","role":"authenticated"}', true);
do $$
begin
  update public.employees set role = 'manager'  where id = '00000000-0000-0000-0000-0000000030a6';
  update public.employees set role = 'employee' where id = '00000000-0000-0000-0000-0000000030a6';
  begin update public.employees set role = 'admin' where id = '00000000-0000-0000-0000-0000000030a6';
        raise exception 'CHECK FAILED: HR exec granted HR admin';
  exception when raise_exception then if sqlerrm not like 'Only HR admin or the super-admin can give or remove%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin update public.employees set role = 'employee' where id = '00000000-0000-0000-0000-0000000030a1';
        raise exception 'CHECK FAILED: HR exec removed HR admin';
  exception when raise_exception then if sqlerrm not like 'Only HR admin or the super-admin can give or remove%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin update public.employees set is_founder = true where id = '00000000-0000-0000-0000-0000000030a6';
        raise exception 'CHECK FAILED: HR exec marked the founder';
  exception when raise_exception then if sqlerrm not like 'Only HR admin or the super-admin can mark the founder%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
