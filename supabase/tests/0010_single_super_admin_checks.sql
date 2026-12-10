-- Only one active super-admin can exist. Rolled back.
begin;
do $$
declare n int;
begin
  select count(*) into n from public.employees where role = 'super_admin' and active;
  if n > 1 then raise exception 'CHECK FAILED: % active super-admins', n; end if;

  -- Make sure one exists, then try to add a second: refused.
  if n = 0 then
    insert into public.employees (email, full_name, role) values ('one-sa@example.test', 'Only SA', 'super_admin');
  end if;
  begin
    insert into public.employees (email, full_name, role) values ('two-sa@example.test', 'Second SA', 'super_admin');
    raise exception 'CHECK FAILED: a second super-admin was created';
  exception when unique_violation then null;
  end;
  -- Promoting an existing employee is refused too.
  insert into public.employees (email, full_name, role) values ('promote-me@example.test', 'Promote Me', 'employee');
  begin
    update public.employees set role = 'super_admin' where email = 'promote-me@example.test';
    raise exception 'CHECK FAILED: an employee was promoted to a second super-admin';
  exception when unique_violation then null;
  end;
  -- An inactive former super-admin doesn't count.
  insert into public.employees (email, full_name, role, active) values ('old-sa@example.test', 'Former SA', 'super_admin', false);
  raise notice 'ALL CHECKS PASSED';
end $$;
rollback;
