-- M6 Policy centre (AC-M6-01, AC-M6-02). Rolled back.
begin;

insert into public.employees (id, email, full_name, role, manager_id, joining_date) values
  ('00000000-0000-0000-0000-0000000023a1', 'pol-hr@example.test',  'Pol HR',  'admin',    null, '2020-01-01'),
  ('00000000-0000-0000-0000-0000000023a2', 'pol-dev@example.test', 'Pol Dev', 'employee', null, '2020-01-01');
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000023b1', 'pol-hr@example.test'),
  ('00000000-0000-0000-0000-0000000023b2', 'pol-dev@example.test');
-- Stand-ins for uploaded PDFs (the app uploads them to the policies bucket first).
insert into storage.objects (bucket_id, name, metadata) values
  ('policies', 'check-v1.pdf', '{"size": 1000}'),
  ('policies', 'check-v2.pdf', '{"size": 2000}');

set local role authenticated;

-- An employee can't publish (AC-M6-01).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000023b2","role":"authenticated"}', true);
do $$
begin
  begin perform public.publish_policy(null, 'Check policy', 'leave', null, public.ist_today(), 'check-v1.pdf');
        raise exception 'CHECK FAILED: employee published a policy';
  exception when insufficient_privilege then null; end;
end $$;

-- HR publishes, then a new version replaces it as current (AC-M6-01, AC-M6-02).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000023b1","role":"authenticated"}', true);
do $$
declare p uuid;
begin
  begin perform public.publish_policy(null, 'Check policy', 'leave', null, public.ist_today(), 'missing.pdf');
        raise exception 'CHECK FAILED: published without a file';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if; end;
  p := public.publish_policy(null, 'Check policy', 'leave', 'How leave works', public.ist_today(), 'check-v1.pdf');
  perform set_config('pol.id', p::text, true);
  if public.publish_policy(p, null, null, null, public.ist_today() + 30, 'check-v2.pdf', 'New sick-leave rule') <> p then
    raise exception 'CHECK FAILED: new version made a new policy';
  end if;
  if (select array_agg(version order by version) from public.policy_versions where policy_id = p) <> array[1, 2] then
    raise exception 'CHECK FAILED: versions are not 1 and 2';
  end if;
  if (select file_size from public.policy_versions where policy_id = p and version = 2) <> 2000 then
    raise exception 'CHECK FAILED: file size not recorded';
  end if;
  begin perform public.publish_policy(null, ' check POLICY ', 'other', null, public.ist_today(), 'check-v1.pdf');
        raise exception 'CHECK FAILED: two live policies share a title';
  exception when unique_violation then null; end;
end $$;

-- Everyone reads both versions; a withdrawn policy disappears for employees only.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000023b2","role":"authenticated"}', true);
do $$
begin
  if (select count(*) from public.policy_versions where policy_id = current_setting('pol.id')::uuid) <> 2 then
    raise exception 'CHECK FAILED: employee cannot see the versions';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'policies' and name = 'check-v1.pdf') then
    raise exception 'CHECK FAILED: employee cannot read the file';
  end if;
  begin perform public.set_policy_active(current_setting('pol.id')::uuid, false);
        raise exception 'CHECK FAILED: employee withdrew a policy';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000023b1","role":"authenticated"}', true);
select public.set_policy_active(current_setting('pol.id')::uuid, false);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000023b2","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.policies where id = current_setting('pol.id')::uuid) then
    raise exception 'CHECK FAILED: employee still sees a withdrawn policy';
  end if;
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
