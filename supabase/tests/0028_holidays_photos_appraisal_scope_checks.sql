-- Holidays (AC-M2-26…27), profile photos (AC-M0-09), appraisal participants and
-- rating labels (AC-M8-06…07). Rolled back.
begin;

insert into public.employees (id, email, full_name, role, manager_id, joining_date, department) values
  ('00000000-0000-0000-0000-0000000028a1', 'hp-hr@example.test',  'HP HR',  'admin',    null, '2020-01-01', 'People'),
  ('00000000-0000-0000-0000-0000000028a2', 'hp-mgr@example.test', 'HP Mgr', 'manager',  null, '2020-01-01', 'Engineering'),
  ('00000000-0000-0000-0000-0000000028a3', 'hp-dev@example.test', 'HP Dev', 'employee', '00000000-0000-0000-0000-0000000028a2', '2020-01-01', 'Engineering'),
  ('00000000-0000-0000-0000-0000000028a4', 'hp-pm@example.test',  'HP PM',  'employee', '00000000-0000-0000-0000-0000000028a2', '2020-01-01', 'Product');
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-0000000028b' || substr(id::text, 36, 1))::uuid, email
  from public.employees where email like 'hp-%@example.test';

-- A clean slate for the dates and the cycle used below.
do $$
declare
  d date := public.ist_today();
  fy integer := case when extract(month from d) >= 4 then extract(year from d)::integer else extract(year from d)::integer - 1 end;
  h text := case when extract(month from d) between 4 and 9 then 'H1' else 'H2' end;
  -- Monday of next week, so the five weekdays are all in the future.
  mon date := d + (8 - extract(isodow from d)::integer);
begin
  -- Real people book leave and WFH, so use the first week nobody has a live request in;
  -- save_holiday() reports how many are booked on the day, and the checks expect 0.
  for i in 1..52 loop
    exit when not exists (
      select 1 from public.request_days rd join public.requests r on r.id = rd.request_id
       where rd.day between mon and mon + 6 and r.kind in ('leave', 'wfh') and r.status in ('pending', 'approved'));
    mon := mon + 7;
  end loop;
  delete from public.appraisal_cycles where fy_start = fy and half = h;
  delete from public.holidays where day between mon and mon + 6;
  perform set_config('hp.fy', fy::text, false);
  perform set_config('hp.half', h, false);
  perform set_config('hp.mon', mon::text, false);
end $$;

set local role authenticated;

-- ---------------------------------------------------------------------------
-- Holidays: only HR changes them; everyone reads them; leave days skip them.
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000028b3","role":"authenticated"}', true);
do $$
begin
  begin perform public.save_holiday(current_setting('hp.mon')::date + 2, 'Not allowed');
        raise exception 'CHECK FAILED: employee added a holiday';
  exception when insufficient_privilege then null; end;
  begin insert into public.holidays (day, name) values (current_setting('hp.mon')::date + 2, 'Direct');
        raise exception 'CHECK FAILED: holiday inserted directly';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000028b1","role":"authenticated"}', true);
do $$
begin
  begin perform public.save_holiday(current_setting('hp.mon')::date + 2, '   ');
        raise exception 'CHECK FAILED: holiday without a name';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if; end;
  if public.save_holiday(current_setting('hp.mon')::date + 2, 'Test Day') <> 0 then
    raise exception 'CHECK FAILED: booked count on an empty day';
  end if;
  perform public.save_holiday(current_setting('hp.mon')::date + 2, 'Test Day (renamed)');
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000028b3","role":"authenticated"}', true);
do $$
begin
  if (select name from public.holidays where day = current_setting('hp.mon')::date + 2) is distinct from 'Test Day (renamed)' then
    raise exception 'CHECK FAILED: employee cannot see the holiday';
  end if;
  -- Mon–Sun with a Wednesday holiday: 4 working days.
  if (select count(*) from public.request_dates(current_setting('hp.mon')::date, current_setting('hp.mon')::date + 6)) <> 4 then
    raise exception 'CHECK FAILED: leave days count the holiday';
  end if;
  if exists (select 1 from public.request_dates(current_setting('hp.mon')::date + 2, current_setting('hp.mon')::date + 2)) then
    raise exception 'CHECK FAILED: a holiday-only request has days';
  end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000028b1","role":"authenticated"}', true);
do $$
begin
  perform public.remove_holiday(current_setting('hp.mon')::date + 2);
  if (select count(*) from public.request_dates(current_setting('hp.mon')::date, current_setting('hp.mon')::date + 6)) <> 5 then
    raise exception 'CHECK FAILED: removed holiday still skipped';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Photos: upload only into my own folder; set_my_photo takes only my own file.
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000028b3","role":"authenticated"}', true);
do $$
declare
  mine text := 'https://abc.supabase.co/storage/v1/object/public/avatars/00000000-0000-0000-0000-0000000028a3/' || gen_random_uuid() || '.jpg';
begin
  insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000028a3/' || gen_random_uuid() || '.jpg');
  begin insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000028a4/' || gen_random_uuid() || '.jpg');
        raise exception 'CHECK FAILED: uploaded into someone else''s folder';
  exception when insufficient_privilege then null; end;

  perform public.set_my_photo(mine);
  if (select photo_url from public.employees where id = '00000000-0000-0000-0000-0000000028a3') is distinct from mine then
    raise exception 'CHECK FAILED: photo not saved';
  end if;
  begin perform public.set_my_photo('https://abc.supabase.co/storage/v1/object/public/avatars/00000000-0000-0000-0000-0000000028a4/' || gen_random_uuid() || '.jpg');
        raise exception 'CHECK FAILED: took a photo from someone else''s folder';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if; end;
  begin perform public.set_my_photo('https://evil.example/x.jpg');
        raise exception 'CHECK FAILED: took an outside URL';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if; end;
  perform public.set_my_photo(null);
  if (select photo_url from public.employees where id = '00000000-0000-0000-0000-0000000028a3') is not null then
    raise exception 'CHECK FAILED: photo not removed';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Appraisal: one department only, with HR's names for the five ratings.
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000028b1","role":"authenticated"}', true);
do $$
declare v_id uuid;
begin
  begin perform public.schedule_appraisal_cycle(current_setting('hp.fy')::integer, current_setting('hp.half'), public.ist_today(), public.ist_today() + 7,
                                                null, array['Nobody here'], null);
        raise exception 'CHECK FAILED: cycle for an empty department';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if; end;
  begin perform public.schedule_appraisal_cycle(current_setting('hp.fy')::integer, current_setting('hp.half'), public.ist_today(), public.ist_today() + 7,
                                                null, null, array['A', 'B', 'C']);
        raise exception 'CHECK FAILED: three rating labels accepted';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if; end;

  v_id := public.schedule_appraisal_cycle(current_setting('hp.fy')::integer, current_setting('hp.half'), public.ist_today(), public.ist_today() + 7,
                                          null, array[' Engineering ', 'Engineering', ''], array['Poor', 'Fair', 'Good', 'Great', 'Stellar']);
  perform set_config('hp.cycle', v_id::text, false);
  if (select departments from public.appraisal_cycles where id = v_id) <> array['Engineering']
     or (select rating_labels[5] from public.appraisal_cycles where id = v_id) <> 'Stellar' then
    raise exception 'CHECK FAILED: participants or labels not saved';
  end if;
end $$;

-- Only Engineering is told (checked as the database owner: nobody else can read others' notifications).
reset role;
do $$
declare v_id uuid := current_setting('hp.cycle')::uuid;
begin
  if (select count(*) from public.notifications where appraisal_cycle_id = v_id and recipient_id in
        ('00000000-0000-0000-0000-0000000028a2', '00000000-0000-0000-0000-0000000028a3')) <> 2 then
    raise exception 'CHECK FAILED: Engineering not told';
  end if;
  if exists (select 1 from public.notifications where appraisal_cycle_id = v_id and recipient_id in
        ('00000000-0000-0000-0000-0000000028a1', '00000000-0000-0000-0000-0000000028a4')) then
    raise exception 'CHECK FAILED: people outside the departments told';
  end if;
end $$;
set local role authenticated;

-- Product isn't in this cycle.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000028b4","role":"authenticated"}', true);
do $$
begin
  begin perform public.submit_self_review(current_setting('hp.cycle')::uuid, 4, 'Not my cycle.');
        raise exception 'CHECK FAILED: non-participant reviewed';
  exception when raise_exception or insufficient_privilege then if sqlerrm like 'CHECK FAILED%' then raise; end if; end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000028b3","role":"authenticated"}', true);
select public.submit_self_review(current_setting('hp.cycle')::uuid, 4, 'Shipped the holiday calendar.');

-- The manager's team list has only the Engineering report.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000028b2","role":"authenticated"}', true);
do $$
begin
  if (select count(*) from public.appraisal_team(current_setting('hp.cycle')::uuid)) <> 1 then
    raise exception 'CHECK FAILED: manager team list not limited to the departments';
  end if;
end $$;

-- Once reviews have started, participants are fixed, but labels can still be renamed.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000028b1","role":"authenticated"}', true);
do $$
begin
  begin perform public.schedule_appraisal_cycle(current_setting('hp.fy')::integer, current_setting('hp.half'), public.ist_today(), public.ist_today() + 7,
                                                null, null, null);
        raise exception 'CHECK FAILED: participants changed after reviews started';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if; end;
  perform public.schedule_appraisal_cycle(current_setting('hp.fy')::integer, current_setting('hp.half'), public.ist_today(), public.ist_today() + 10,
                                          null, array['Engineering'], array['1', '2', '3', '4', 'Top']);
  if (select rating_labels[5] from public.appraisal_cycles where id = current_setting('hp.cycle')::uuid) <> 'Top' then
    raise exception 'CHECK FAILED: labels not renamed';
  end if;
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
