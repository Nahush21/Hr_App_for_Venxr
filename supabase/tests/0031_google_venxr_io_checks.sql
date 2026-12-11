-- Google self sign-up for @venxr.tech and @venxr.io (0031). Rolled back.
begin;

-- Both company domains are created as basic employees.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000031b1', 'io-new@venxr.io',   '{"provider":"google"}', '{"name":"IO New"}'),
  ('00000000-0000-0000-0000-0000000031b2', 'tech-new@venxr.tech', '{"provider":"google"}', '{"full_name":"Tech New"}');
do $$
begin
  if (select count(*) from public.employees
       where email in ('io-new@venxr.io', 'tech-new@venxr.tech') and role = 'employee' and active) <> 2 then
    raise exception 'CHECK FAILED: venxr.io / venxr.tech Google users not created';
  end if;
  if (select full_name from public.employees where email = 'io-new@venxr.io') <> 'IO New' then
    raise exception 'CHECK FAILED: name not taken from Google';
  end if;
end $$;

-- Rejected: look-alike domains, another domain, a password sign-up, a deactivated employee.
insert into public.employees (id, email, full_name, active) values
  ('00000000-0000-0000-0000-0000000031a9', 'io-gone@venxr.io', 'IO Gone', false);
do $$
declare c record;
begin
  for c in select * from (values
      ('00000000-0000-0000-0000-0000000031c1'::uuid, 'a@evil-venxr.io',  '{"provider":"google"}'::jsonb),
      ('00000000-0000-0000-0000-0000000031c2'::uuid, 'a@sub.venxr.io',   '{"provider":"google"}'::jsonb),
      ('00000000-0000-0000-0000-0000000031c3'::uuid, 'a@vexr.io',        '{"provider":"google"}'::jsonb),
      ('00000000-0000-0000-0000-0000000031c4'::uuid, 'a@venxr.io.com',   '{"provider":"google"}'::jsonb),
      ('00000000-0000-0000-0000-0000000031c5'::uuid, 'a@gmail.com',      '{"provider":"google"}'::jsonb),
      ('00000000-0000-0000-0000-0000000031c6'::uuid, 'pass@venxr.io',    '{"provider":"email"}'::jsonb),
      ('00000000-0000-0000-0000-0000000031c7'::uuid, 'io-gone@venxr.io', '{"provider":"google"}'::jsonb)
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
