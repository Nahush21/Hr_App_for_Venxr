-- Product fixes from the brief checklist (decision-log #37–#39):
--   1. Holiday calendar (M2-S2): HR lists company holidays; leave and WFH days skip them.
--   2. Profile photos (M0-3): each person uploads their own photo.
--   3. Appraisal participants and rating labels (M8-1): HR picks everyone or some
--      departments, and names the five rating levels.

-- ---------------------------------------------------------------------------
-- 1. Holidays
-- ---------------------------------------------------------------------------
create table public.holidays (
  id         uuid primary key default gen_random_uuid(),
  day        date not null unique,
  name       text not null check (length(trim(name)) between 1 and 60),
  created_by uuid references public.employees (id) on delete set null,
  created_at timestamptz not null default now()
);
create trigger holidays_audit after insert or update or delete on public.holidays
  for each row execute function public.write_audit();

alter table public.holidays enable row level security;
-- Everyone signed in sees the holiday list (it's on their calendar).
create policy holidays_read on public.holidays for select to authenticated
  using (me() is not null);
revoke insert, update, delete on public.holidays from authenticated;

-- HR adds or renames a holiday. Returns how many people already have leave or WFH that day:
-- their requests aren't changed (they can cancel and reapply to get the day back).
create or replace function public.save_holiday(p_day date, p_name text) returns integer
language plpgsql security definer set search_path = public as $$
declare v_booked integer;
begin
  if not is_admin() then
    raise exception 'Only HR can change holidays' using errcode = 'insufficient_privilege';
  end if;
  if p_day is null then raise exception 'Pick the date.'; end if;
  if p_name is null or length(trim(p_name)) = 0 then raise exception 'Give the holiday a name.'; end if;
  if length(trim(p_name)) > 60 then raise exception 'Keep the name under 60 characters.'; end if;
  if p_day < ist_today() - 365 or p_day > ist_today() + 730 then
    raise exception 'Pick a date within the last year or the next two years.';
  end if;
  insert into holidays (day, name, created_by) values (p_day, trim(p_name), me())
  on conflict (day) do update set name = excluded.name;

  select count(distinct r.requester_id) into v_booked
    from request_days d join requests r on r.id = d.request_id
   where d.day = p_day and r.kind in ('leave', 'wfh') and r.status in ('pending', 'approved');
  return v_booked;
end $$;

create or replace function public.remove_holiday(p_day date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then
    raise exception 'Only HR can change holidays' using errcode = 'insufficient_privilege';
  end if;
  delete from holidays where day = p_day;
end $$;

revoke execute on function public.save_holiday(date, text) from public, anon;
grant execute on function public.save_holiday(date, text) to authenticated;
revoke execute on function public.remove_holiday(date) from public, anon;
grant execute on function public.remove_holiday(date) to authenticated;

-- Leave and WFH count weekdays that aren't company holidays (was weekdays only, 0006).
-- submit_leave and submit_wfh both build their days from this.
create or replace function public.request_dates(p_start date, p_end date)
returns setof date language sql stable security definer set search_path = public as $$
  select d::date
    from generate_series(p_start, p_end, interval '1 day') d
   where extract(isodow from d) < 6
     and not exists (select 1 from holidays h where h.day = d::date)
$$;

-- ---------------------------------------------------------------------------
-- 2. Profile photos: public bucket, one folder per person: avatars/<employee id>/<random>.jpg
-- Public so every avatar on every screen loads without signing; names are random.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy avatars_upload_own on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = me()::text);
create policy avatars_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = me()::text);

-- Sets (or, with null, removes) my photo. Only a file in my own avatars folder is accepted.
create or replace function public.set_my_photo(p_url text) returns void
language plpgsql security definer set search_path = public as $$
declare v_me uuid := me();
begin
  if v_me is null then raise exception 'Sign in first' using errcode = 'insufficient_privilege'; end if;
  if p_url is not null and p_url !~ ('^https://[^/ ]+/storage/v1/object/public/avatars/' || v_me::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$') then
    raise exception 'Upload the photo from the app.';
  end if;
  update employees set photo_url = p_url where id = v_me;
end $$;
revoke execute on function public.set_my_photo(text) from public, anon;
grant execute on function public.set_my_photo(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Appraisal participants and rating labels
-- ---------------------------------------------------------------------------
alter table public.appraisal_cycles
  add column departments text[] check (departments is null or cardinality(departments) between 1 and 50),
  add column rating_labels text[] not null
    default array['Needs improvement', 'Below expectations', 'Meets expectations', 'Exceeds expectations', 'Outstanding']
    check (cardinality(rating_labels) = 5
           and array_position(rating_labels, null) is null
           and length(array_to_string(rating_labels, '')) <= 5 * 40);

-- Who takes part: active people (not the super-admin account) who joined by the end of the
-- half and, when HR picked departments, work in one of them.
create or replace function public.is_appraisal_participant(p_cycle uuid, p_employee uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from appraisal_cycles c
      join employees e on e.id = p_employee
     where c.id = p_cycle and e.active and e.role <> 'super_admin'
       and e.joining_date <= (appraisal_period(c.fy_start, c.half)).period_to
       and (c.departments is null or e.department = any (c.departments)))
$$;
revoke execute on function public.is_appraisal_participant(uuid, uuid) from public, anon, authenticated;

drop function public.schedule_appraisal_cycle(integer, text, date, date, text);

-- As in 0026, plus participants (null = everyone) and the names of ratings 1–5 (null = keep / default).
-- Participants can't change once someone has started a review.
create or replace function public.schedule_appraisal_cycle(
  p_fy integer, p_half text, p_from date, p_to date, p_note text default null,
  p_departments text[] default null, p_labels text[] default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id     uuid;
  v_status text;
  v_depts  text[];
  v_labels text[];
  v_old    text[];
  v_period record;
begin
  if not is_admin() then
    raise exception 'Only HR can schedule appraisal cycles' using errcode = 'insufficient_privilege';
  end if;
  if p_half not in ('H1', 'H2') or p_fy is null or p_fy not between 2000 and 2100 then
    raise exception 'Pick the financial year and half (H1 Apr–Sep or H2 Oct–Mar).';
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'The review window needs a start and an end date on or after it.';
  end if;
  if p_to - p_from > 30 then
    raise exception 'Keep the review window to a month or less (31 days).';
  end if;
  select * into v_period from appraisal_period(p_fy, p_half);
  if p_from < v_period.period_from or p_from > v_period.period_to + 60 then
    raise exception 'The window should start between % and %.', to_char(v_period.period_from, 'DD Mon YYYY'), to_char(v_period.period_to + 60, 'DD Mon YYYY');
  end if;

  -- Departments: trimmed, blanks dropped, no repeats; an empty list means everyone.
  select array_agg(distinct trim(d) order by trim(d)) into v_depts
    from unnest(coalesce(p_departments, '{}')) d where length(trim(d)) > 0;
  if v_depts is not null and not exists (
    select 1 from employees e where e.active and e.role <> 'super_admin' and e.department = any (v_depts)) then
    raise exception 'Nobody active works in the departments you picked.';
  end if;

  if p_labels is not null then
    select array_agg(trim(l) order by i) into v_labels from unnest(p_labels) with ordinality as t(l, i);
    if cardinality(v_labels) <> 5 or exists (select 1 from unnest(v_labels) l where l is null or length(l) = 0 or length(l) > 40) then
      raise exception 'Name all five rating levels (up to 40 characters each).';
    end if;
  end if;

  select id, status, departments into v_id, v_status, v_old from appraisal_cycles where fy_start = p_fy and half = p_half;
  if v_status = 'closed' then
    raise exception 'That cycle is already closed.';
  end if;

  if v_id is null then
    if p_to < ist_today() then
      raise exception 'The review window has to end today or later.';
    end if;
    insert into appraisal_cycles (fy_start, half, review_from, review_to, note, created_by, departments)
    values (p_fy, p_half, p_from, p_to, nullif(trim(coalesce(p_note, '')), ''), me(), v_depts)
    returning id into v_id;
    if v_labels is not null then update appraisal_cycles set rating_labels = v_labels where id = v_id; end if;
  else
    if v_old is distinct from v_depts and exists (select 1 from appraisals where cycle_id = v_id) then
      raise exception 'Reviews have started, so the people taking part can''t change now.';
    end if;
    update appraisal_cycles
       set review_from = p_from, review_to = p_to, note = nullif(trim(coalesce(p_note, '')), ''),
           departments = v_depts, rating_labels = coalesce(v_labels, rating_labels)
     where id = v_id;
  end if;
  perform _notify_cycle(v_id, 'appraisal_scheduled');
  return v_id;
end $$;
revoke execute on function public.schedule_appraisal_cycle(integer, text, date, date, text, text[], text[]) from public, anon;
grant execute on function public.schedule_appraisal_cycle(integer, text, date, date, text, text[], text[]) to authenticated;
