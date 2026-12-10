-- S8 checks: no reporting loops, no deactivating a manager with reports, HR-only edits. Rolled back.
begin;

insert into public.employees (id, email, full_name, role, manager_id) values
  ('00000000-0000-0000-0000-0000000014a1', 'og-boss@example.test', 'OG Boss', 'manager', null),
  ('00000000-0000-0000-0000-0000000014a5', 'og-hr@example.test',   'OG HR',   'admin',   null);
insert into public.employees (id, email, full_name, role, manager_id) values
  ('00000000-0000-0000-0000-0000000014a2', 'og-lead@example.test', 'OG Lead', 'manager', '00000000-0000-0000-0000-0000000014a1');
insert into public.employees (id, email, full_name, role, manager_id) values
  ('00000000-0000-0000-0000-0000000014a3', 'og-dev@example.test',  'OG Dev',  'employee', '00000000-0000-0000-0000-0000000014a2');
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-0000000014b' || substr(id::text, 36, 1))::uuid, email
  from public.employees where email like 'og-%@example.test';

set local role authenticated;

-- HR edits the tree.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000014b5","role":"authenticated"}', true);
do $$
declare n int;
begin
  -- Boss → Lead → Dev. Making Boss report to Dev would be a loop (AC-M7-04).
  begin
    update public.employees set manager_id = '00000000-0000-0000-0000-0000000014a3' where id = '00000000-0000-0000-0000-0000000014a1';
    raise exception 'CHECK FAILED: loop accepted';
  exception when check_violation then if sqlerrm not like 'That would make a loop%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin
    update public.employees set manager_id = id where id = '00000000-0000-0000-0000-0000000014a2';
    raise exception 'CHECK FAILED: self-manager accepted';
  exception when check_violation then null; end;

  -- A valid move: Dev now reports straight to Boss.
  update public.employees set manager_id = '00000000-0000-0000-0000-0000000014a1' where id = '00000000-0000-0000-0000-0000000014a3';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'CHECK FAILED: valid manager change'; end if;

  -- Lead has no reports now → can be deactivated. Boss still has reports → refused.
  update public.employees set active = false where id = '00000000-0000-0000-0000-0000000014a2';
  begin
    update public.employees set active = false where id = '00000000-0000-0000-0000-0000000014a1';
    raise exception 'CHECK FAILED: manager with reports deactivated';
  exception when check_violation then if sqlerrm not like 'Move 1 report(s)%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;

  -- An inactive person can't become a manager.
  begin
    update public.employees set manager_id = '00000000-0000-0000-0000-0000000014a2' where id = '00000000-0000-0000-0000-0000000014a3';
    raise exception 'CHECK FAILED: inactive manager accepted';
  exception when check_violation then null; end;

  -- HR adds a new joiner.
  insert into public.employees (email, full_name, role, manager_id, department)
  values ('og-new@example.test', 'OG New', 'employee', '00000000-0000-0000-0000-0000000014a1', 'Product Engineering');
end $$;

-- An employee can't edit anyone, including themselves.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000014b3","role":"authenticated"}', true);
do $$
declare n int;
begin
  update public.employees set manager_id = null, designation = 'CEO' where id = '00000000-0000-0000-0000-0000000014a3';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'CHECK FAILED: employee edited their own record'; end if;
  raise notice 'ALL CHECKS PASSED';
end $$;
rollback;
