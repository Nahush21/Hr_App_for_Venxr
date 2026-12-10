-- Feature-flag permissions. Rolled back; success = "ALL CHECKS PASSED".
begin;

-- Only one active super-admin may exist (0010): step the real one aside for this
-- rolled-back test so the test can create its own.
update public.employees set active = false where role = 'super_admin' and email not like '%@example.test';


insert into public.employees (id, email, full_name, role) values
  ('00000000-0000-0000-0000-0000000000c1', 'flag-boss@example.test', 'Flag Boss', 'super_admin'),
  ('00000000-0000-0000-0000-0000000000c2', 'flag-hr@example.test',   'Flag HR',   'admin');
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'flag-boss@example.test'),
  ('00000000-0000-0000-0000-0000000000d2', 'flag-hr@example.test');

set local role authenticated;

-- HR admin can read flags but not switch them.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d2","role":"authenticated"}', true);
do $$
declare n int;
begin
  select count(*) into n from public.feature_flags;
  if n < 7 then raise exception 'CHECK FAILED: admin should read all flags (saw %)', n; end if;
  update public.feature_flags set enabled = true where key = 'attendance';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'CHECK FAILED: admin switched a flag'; end if;
end $$;

-- Super-admin can switch a flag, and the change is audited.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);
do $$
declare n int;
begin
  update public.feature_flags set enabled = true where key = 'attendance';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'CHECK FAILED: super-admin could not switch a flag'; end if;
  select count(*) into n from public.audit_log where entity = 'feature_flags' and entity_id = 'attendance';
  if n = 0 then raise exception 'CHECK FAILED: flag change was not audited'; end if;
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
