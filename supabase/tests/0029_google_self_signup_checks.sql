-- Google self sign-up for @venxr.tech (0029). Rolled back.
begin;

-- 1. A new @venxr.tech Google user is created as a basic employee.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000029b1', 'gs-new@venxr.tech',
   '{"provider":"google","providers":["google"]}', '{"full_name":"GS New","avatar_url":"https://x.test/p.png"}');
do $$
declare e record;
begin
  select * into e from public.employees where email = 'gs-new@venxr.tech';
  if e.id is null then raise exception 'CHECK FAILED: venxr.tech Google user not created'; end if;
  if e.auth_user_id <> '00000000-0000-0000-0000-0000000029b1' then raise exception 'CHECK FAILED: not linked'; end if;
  if e.role <> 'employee' or not e.active or e.full_name <> 'GS New' or e.photo_url <> 'https://x.test/p.png' then
    raise exception 'CHECK FAILED: wrong defaults %', row_to_json(e);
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
  if (select count(*) from public.employees where email = 'gs-hr-added@venxr.tech') <> 1 then
    raise exception 'CHECK FAILED: duplicate employee';
  end if;
end $$;

-- 3. Rejected: another domain, a password sign-up, and a deactivated employee.
insert into public.employees (id, email, full_name, active) values
  ('00000000-0000-0000-0000-0000000029a5', 'gs-gone@venxr.tech', 'GS Gone', false);
do $$
declare c record;
begin
  for c in select * from (values
      ('00000000-0000-0000-0000-0000000029b3'::uuid, 'gs-out@gmail.com',    '{"provider":"google"}'::jsonb),
      ('00000000-0000-0000-0000-0000000029b4'::uuid, 'gs-pass@venxr.tech',  '{"provider":"email"}'::jsonb),
      ('00000000-0000-0000-0000-0000000029b5'::uuid, 'gs-gone@venxr.tech',  '{"provider":"google"}'::jsonb),
      ('00000000-0000-0000-0000-0000000029b6'::uuid, 'gs@evil-venxr.tech',  '{"provider":"google"}'::jsonb)
    ) as t(id, email, app) loop
    begin
      insert into auth.users (id, email, raw_app_meta_data) values (c.id, c.email, c.app);
      raise exception 'CHECK FAILED: % was allowed in', c.email;
    exception when raise_exception then
      if sqlerrm like 'CHECK FAILED%' then raise; end if;
    end;
  end loop;
end $$;

do $$ begin raise notice 'ALL CHECKS PASSED'; end $$;
rollback;
