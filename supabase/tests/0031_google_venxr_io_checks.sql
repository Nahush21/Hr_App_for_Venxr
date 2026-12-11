-- Company domains in the auth trigger: @venxr.tech and @venanalytics.io (0031, final form in 0033). Rolled back.
begin;

-- Both company domains are let through, whatever the auth metadata says at insert time.
insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000031b1', 'va-new@venanalytics.io', '{}'),
  ('00000000-0000-0000-0000-0000000031b2', 'tech-new@venxr.tech',    null);
do $$
begin
  if (select count(*) from auth.users
       where id in ('00000000-0000-0000-0000-0000000031b1', '00000000-0000-0000-0000-0000000031b2')) <> 2 then
    raise exception 'CHECK FAILED: venanalytics.io / venxr.tech users not allowed';
  end if;
end $$;

-- Rejected: the dropped venxr.io, look-alikes, another domain, a deactivated employee.
insert into public.employees (id, email, full_name, active) values
  ('00000000-0000-0000-0000-0000000031a9', 'va-gone@venanalytics.io', 'VA Gone', false);
do $$
declare c record;
begin
  for c in select * from (values
      ('00000000-0000-0000-0000-0000000031c1'::uuid, 'a@venxr.io'),
      ('00000000-0000-0000-0000-0000000031c2'::uuid, 'a@venxr.in'),
      ('00000000-0000-0000-0000-0000000031c3'::uuid, 'a@evil-venanalytics.io'),
      ('00000000-0000-0000-0000-0000000031c4'::uuid, 'a@sub.venanalytics.io'),
      ('00000000-0000-0000-0000-0000000031c5'::uuid, 'a@venanalytics.io.com'),
      ('00000000-0000-0000-0000-0000000031c6'::uuid, 'a@gmail.com'),
      ('00000000-0000-0000-0000-0000000031c7'::uuid, 'va-gone@venanalytics.io')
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
