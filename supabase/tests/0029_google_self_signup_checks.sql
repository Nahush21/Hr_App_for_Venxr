-- Company-domain sign-up through the auth trigger (0029, final form in 0032). Rolled back.
-- The employee row for a new Google user is created by /auth/callback, not here.
begin;

-- 1. A new @venxr.tech user is let through (no employee row yet).
insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000029b1', 'gs-new@venxr.tech', '{"provider":"google"}');
do $$
begin
  if not exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000029b1') then
    raise exception 'CHECK FAILED: venxr.tech user not allowed';
  end if;
end $$;

-- 2. An employee HR already added is linked, not duplicated.
insert into public.employees (id, email, full_name) values
  ('00000000-0000-0000-0000-0000000029a2', 'gs-hr-added@venxr.tech', 'GS Added');
insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000029b2', 'gs-hr-added@venxr.tech', '{"provider":"google"}');
do $$
begin
  if (select auth_user_id from public.employees where id = '00000000-0000-0000-0000-0000000029a2')
     is distinct from '00000000-0000-0000-0000-0000000029b2' then
    raise exception 'CHECK FAILED: existing employee not linked';
  end if;
end $$;

-- 3. Rejected: another domain, a look-alike, and a deactivated employee.
insert into public.employees (id, email, full_name, active) values
  ('00000000-0000-0000-0000-0000000029a5', 'gs-gone@venxr.tech', 'GS Gone', false);
do $$
declare c record;
begin
  for c in select * from (values
      ('00000000-0000-0000-0000-0000000029b3'::uuid, 'gs-out@gmail.com'),
      ('00000000-0000-0000-0000-0000000029b5'::uuid, 'gs-gone@venxr.tech'),
      ('00000000-0000-0000-0000-0000000029b6'::uuid, 'gs@evil-venxr.tech')
    ) as t(id, email) loop
    begin
      insert into auth.users (id, email, raw_app_meta_data) values (c.id, c.email, '{"provider":"google"}');
      raise exception 'CHECK FAILED: % was allowed in', c.email;
    exception when raise_exception then
      if sqlerrm like 'CHECK FAILED%' then raise; end if;
    end;
  end loop;
end $$;

do $$ begin raise notice 'ALL CHECKS PASSED'; end $$;
rollback;
