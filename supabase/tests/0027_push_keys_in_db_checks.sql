-- Pop-up keys stored in the database: only the public key is readable by users. Rolled back.
begin;

insert into public.employees (id, email, full_name, role, manager_id, joining_date) values
  ('00000000-0000-0000-0000-0000000027a1', 'pk-dev@example.test', 'PK Dev', 'employee', null, '2020-01-01');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000027b1', 'pk-dev@example.test');

select public.set_push_keys(repeat('B', 87), repeat('p', 43), 'mailto:hr@example.test');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000027b1","role":"authenticated"}', true);
do $$
begin
  if public.push_public_key() is distinct from repeat('B', 87) then
    raise exception 'CHECK FAILED: public key not readable';
  end if;
  if exists (select 1 from public.push_settings) then
    raise exception 'CHECK FAILED: push settings (private key) readable';
  end if;
  begin perform public.set_push_keys(repeat('C', 87), repeat('q', 43));
        raise exception 'CHECK FAILED: employee changed the keys';
  exception when insufficient_privilege then null; end;
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
