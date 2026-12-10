-- Security baseline, re-run after every migration. Read-only.
-- Success = "ALL CHECKS PASSED".
do $$
declare
  bad text;
begin
  select string_agg(c.relname, ', ') into bad
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
  if bad is not null then raise exception 'CHECK FAILED: RLS is off on: %', bad; end if;

  select string_agg(table_name || ':' || privilege_type, ', ') into bad
    from information_schema.role_table_grants
   where table_schema = 'public' and grantee = 'anon';
  if bad is not null then raise exception 'CHECK FAILED: anon has table privileges: %', bad; end if;

  select string_agg(table_name, ', ') into bad
    from information_schema.role_table_grants
   where table_schema = 'public' and grantee = 'authenticated' and privilege_type = 'TRUNCATE';
  if bad is not null then raise exception 'CHECK FAILED: authenticated can TRUNCATE (bypasses RLS): %', bad; end if;

  select string_agg(t.table_name, ', ') into bad
    from information_schema.tables t
   where t.table_schema = 'public' and t.table_type = 'BASE TABLE'
     and not has_table_privilege('service_role', format('public.%I', t.table_name), 'SELECT, INSERT, UPDATE, DELETE');
  if bad is not null then raise exception 'CHECK FAILED: service_role lacks access to: %', bad; end if;

  select string_agg(t.table_name, ', ') into bad
    from information_schema.tables t
   where t.table_schema = 'public' and t.table_type = 'BASE TABLE'
     and not has_table_privilege('authenticated', format('public.%I', t.table_name), 'SELECT');
  if bad is not null then raise exception 'CHECK FAILED: authenticated cannot read (RLS never gets a say): %', bad; end if;

  raise notice 'ALL CHECKS PASSED';
end $$;
