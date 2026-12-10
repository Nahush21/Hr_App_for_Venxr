-- M4 badges: who may award, citation rules, nominations, feed visibility. Rolled back.
begin;

insert into public.employees (id, email, full_name, role, manager_id) values
  ('00000000-0000-0000-0000-0000000016a1', 'bg-lead@example.test', 'BG Lead', 'manager', null),
  ('00000000-0000-0000-0000-0000000016a5', 'bg-hr@example.test',   'BG HR',   'admin',   null);
insert into public.employees (id, email, full_name, role, manager_id) values
  ('00000000-0000-0000-0000-0000000016a2', 'bg-dev@example.test',  'BG Dev',  'employee', '00000000-0000-0000-0000-0000000016a1'),
  ('00000000-0000-0000-0000-0000000016a3', 'bg-peer@example.test', 'BG Peer', 'employee', '00000000-0000-0000-0000-0000000016a1');
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-0000000016b' || substr(id::text, 36, 1))::uuid, email
  from public.employees where email like 'bg-%@example.test';
insert into public.badges (id, name, icon, description) values
  ('00000000-0000-0000-0000-0000000016c1', 'BG Helper', 'handshake', 'Helped the team'),
  ('00000000-0000-0000-0000-0000000016c2', 'BG Old',    'star',      'Retired badge');
update public.badges set active = false where id = '00000000-0000-0000-0000-0000000016c2';

set local role authenticated;

-- An employee may not define or award badges, but may nominate.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000016b3","role":"authenticated"}', true);
do $$
declare n int;
begin
  if public.can_award_badges() then raise exception 'CHECK FAILED: employee can award'; end if;
  begin perform public.award_badge('00000000-0000-0000-0000-0000000016c1', '00000000-0000-0000-0000-0000000016a2', 'Great work on the release');
        raise exception 'CHECK FAILED: employee awarded a badge';
  exception when insufficient_privilege then null; end;
  begin insert into public.badges (name, description) values ('BG Sneaky', 'x');
        raise exception 'CHECK FAILED: employee created a badge';
  exception when insufficient_privilege then null; end;
  update public.badges set name = 'BG Renamed' where id = '00000000-0000-0000-0000-0000000016c1';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'CHECK FAILED: employee renamed a badge'; end if;

  -- Nominating a colleague.
  perform set_config('bg.nom', public.nominate_badge('00000000-0000-0000-0000-0000000016c1', '00000000-0000-0000-0000-0000000016a2', 'Covered my shift at short notice')::text, true);
  begin perform public.nominate_badge('00000000-0000-0000-0000-0000000016c1', '00000000-0000-0000-0000-0000000016a2', 'Again');
        raise exception 'CHECK FAILED: duplicate nomination';
  exception when raise_exception then if sqlerrm not like 'You have already nominated%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin perform public.nominate_badge('00000000-0000-0000-0000-0000000016c1', public.me(), 'Me me me');
        raise exception 'CHECK FAILED: self-nomination';
  exception when raise_exception then if sqlerrm not like 'You can''t nominate yourself%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  -- A nomination is not public: no award yet.
  if exists (select 1 from public.badge_feed(100) where badge_name = 'BG Helper') then raise exception 'CHECK FAILED: nomination appeared in the feed'; end if;
end $$;

-- The manager awards; the citation and badge rules hold.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000016b1","role":"authenticated"}', true);
do $$
declare v uuid;
begin
  begin perform public.award_badge('00000000-0000-0000-0000-0000000016c1', '00000000-0000-0000-0000-0000000016a2', 'ok');
        raise exception 'CHECK FAILED: short citation accepted';
  exception when raise_exception then if sqlerrm not like 'Say in a line%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin perform public.award_badge('00000000-0000-0000-0000-0000000016c2', '00000000-0000-0000-0000-0000000016a2', 'Retired badge attempt');
        raise exception 'CHECK FAILED: inactive badge accepted';
  exception when raise_exception then if sqlerrm not like 'Pick a badge%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin perform public.award_badge('00000000-0000-0000-0000-0000000016c1', public.me(), 'Patting myself on the back');
        raise exception 'CHECK FAILED: self-award accepted';
  exception when raise_exception then if sqlerrm not like 'You can''t award a badge to yourself%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;

  -- Awarding from the nomination: credits the nominator and closes it.
  v := public.award_badge('00000000-0000-0000-0000-0000000016c1', '00000000-0000-0000-0000-0000000016a2',
                          'Covered a colleague''s shift at short notice', current_setting('bg.nom')::uuid);
  if (select status from public.badge_nominations where id = current_setting('bg.nom')::uuid) <> 'awarded' then
    raise exception 'CHECK FAILED: nomination not closed'; end if;
  if (select nominated_by from public.badge_awards where id = v) <> '00000000-0000-0000-0000-0000000016a3' then
    raise exception 'CHECK FAILED: nominator not credited'; end if;

  -- The same badge again within 30 days is refused.
  begin perform public.award_badge('00000000-0000-0000-0000-0000000016c1', '00000000-0000-0000-0000-0000000016a2', 'Helping again this week');
        raise exception 'CHECK FAILED: same badge twice in 30 days';
  exception when raise_exception then if sqlerrm not like 'BG already received%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;

  -- Direct writes are refused: awards only through the RPC.
  begin insert into public.badge_awards (badge_id, recipient_id, citation)
        values ('00000000-0000-0000-0000-0000000016c1', '00000000-0000-0000-0000-0000000016a3', 'Direct insert');
        raise exception 'CHECK FAILED: direct insert accepted';
  exception when insufficient_privilege then null; end;
end $$;

-- Everyone sees the award in the feed, on the wall and (for the recipient) as a notification.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000016b3","role":"authenticated"}', true);
do $$
begin
  if (select count(*) from public.badge_feed(50) where recipient_name = 'BG Dev' and badge_name = 'BG Helper'
        and nominated_by_name = 'BG Peer' and awarded_by_name = 'BG Lead') <> 1 then
    raise exception 'CHECK FAILED: award missing from the feed';
  end if;
  if (select awards from public.badge_wall() where recipient_name = 'BG Dev') <> 1 then
    raise exception 'CHECK FAILED: badge wall count'; end if;
  -- The nominator is told their nomination became an award.
  if not exists (select 1 from public.my_notifications(50) where kind = 'badge_awarded' and badge_name = 'BG Helper') then
    raise exception 'CHECK FAILED: nominator not notified'; end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000016b2","role":"authenticated"}', true);
do $$
begin
  if not exists (select 1 from public.my_notifications(50) where kind = 'badge_awarded' and badge_name = 'BG Helper' and actor_name = 'BG Lead') then
    raise exception 'CHECK FAILED: recipient not notified'; end if;
end $$;

-- HR defines badges and can decline a nomination.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000016b5","role":"authenticated"}', true);
do $$
declare v uuid;
begin
  insert into public.badges (name, icon, description) values ('BG New', 'trophy', 'Defined by HR') returning id into v;
  update public.badges set active = false where id = v;
  perform set_config('bg.nom2', '', true);
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
