-- Venxr People — M4 Badges: recognition, given from time to time, visible to everyone.
-- HR defines the badges; the super-admin, HR and managers award one to an employee with
-- a citation; badges show on the profile and in a company-wide feed.
-- Employees can nominate a colleague; an awarder turns a nomination into an award.

create type public.badge_icon as enum (
  'award', 'star', 'trophy', 'heart', 'rocket', 'lightbulb', 'handshake', 'target', 'shield', 'sparkles', 'zap', 'flame');

create table public.badges (
  id          uuid primary key default gen_random_uuid(),
  name        citext not null unique check (length(trim(name::text)) between 2 and 40),
  icon        public.badge_icon not null default 'award',
  description text not null check (length(trim(description)) between 1 and 200),
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.badge_awards (
  id           uuid primary key default gen_random_uuid(),
  badge_id     uuid not null references public.badges (id) on delete cascade,
  recipient_id uuid not null references public.employees (id) on delete cascade,
  awarded_by   uuid references public.employees (id) on delete set null,
  citation     text not null check (length(trim(citation)) between 5 and 300),
  -- Set when the award came from a colleague's nomination.
  nominated_by uuid references public.employees (id) on delete set null,
  created_at   timestamptz not null default now()
);
create index badge_awards_recipient_idx on public.badge_awards (recipient_id, created_at desc);
create index badge_awards_feed_idx on public.badge_awards (created_at desc);

-- A colleague suggests a badge; it is not public until an awarder gives it.
create table public.badge_nominations (
  id           uuid primary key default gen_random_uuid(),
  badge_id     uuid not null references public.badges (id) on delete cascade,
  recipient_id uuid not null references public.employees (id) on delete cascade,
  nominated_by uuid not null references public.employees (id) on delete cascade,
  citation     text not null check (length(trim(citation)) between 5 and 300),
  status       text not null default 'pending' check (status in ('pending', 'awarded', 'declined')),
  decided_by   uuid references public.employees (id) on delete set null,
  decided_at   timestamptz,
  created_at   timestamptz not null default now()
);
create index badge_nominations_pending_idx on public.badge_nominations (created_at) where status = 'pending';

create trigger badges_touch before update on public.badges
  for each row execute function public.touch_updated_at();
create trigger badges_audit after insert or update or delete on public.badges
  for each row execute function public.write_audit();
create trigger badge_awards_audit after insert or update or delete on public.badge_awards
  for each row execute function public.write_audit();

alter table public.badges            enable row level security;
alter table public.badge_awards      enable row level security;
alter table public.badge_nominations enable row level security;

-- Recognition is public inside Venxr: every signed-in employee sees badges and awards.
create policy badges_read on public.badges
  for select to authenticated using (me() is not null);
create policy badges_admin_write on public.badges
  for all to authenticated using (is_admin()) with check (is_admin());
create policy badge_awards_read on public.badge_awards
  for select to authenticated using (me() is not null);
-- Nominations stay private: the nominator, the people who can act on them, and HR.
create policy badge_nominations_read on public.badge_nominations
  for select to authenticated using (nominated_by = me() or is_admin() or my_role() = 'manager');

revoke all on public.badges, public.badge_awards, public.badge_nominations from anon;
revoke truncate, references, trigger on public.badges from authenticated;
revoke insert, update, delete, truncate, references, trigger on public.badge_awards, public.badge_nominations from authenticated;
grant select, insert, update, delete on public.badges to authenticated;
grant select on public.badge_awards, public.badge_nominations to authenticated;
grant all on public.badges, public.badge_awards, public.badge_nominations to service_role;

alter table public.notifications add column badge_award_id uuid references public.badge_awards (id) on delete cascade;
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind = any (array[
  'request_submitted', 'request_approved', 'request_rejected', 'request_question', 'request_reply',
  'expense_submitted', 'expense_approved', 'expense_rejected', 'expense_paid',
  'badge_awarded', 'badge_nominated']));

-- ---------------------------------------------------------------------------
-- Awarding
-- ---------------------------------------------------------------------------

create or replace function public.can_award_badges() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(my_role() in ('super_admin', 'admin', 'manager'), false)
$$;

create or replace function public.award_badge(
  p_badge_id uuid, p_recipient_id uuid, p_citation text, p_nomination_id uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_me        uuid := me();
  v_badge     badges;
  v_recipient employees;
  v_nom       badge_nominations;
  v_id        uuid;
begin
  if v_me is null then raise exception 'Sign in again to continue.' using errcode = 'insufficient_privilege'; end if;
  if not can_award_badges() then
    raise exception 'Only a manager, HR or the super-admin can award badges.' using errcode = 'insufficient_privilege';
  end if;

  p_citation := nullif(trim(p_citation), '');
  if p_citation is null or length(p_citation) < 5 then raise exception 'Say in a line what they did. Everyone will see it.'; end if;
  if length(p_citation) > 300 then raise exception 'Keep the citation under 300 characters.'; end if;

  select * into v_badge from badges where id = p_badge_id and active;
  if not found then raise exception 'Pick a badge.'; end if;
  select * into v_recipient from employees where id = p_recipient_id and active for update;
  if not found then raise exception 'Pick an active employee.'; end if;
  if v_recipient.id = v_me then raise exception 'You can''t award a badge to yourself.'; end if;
  if v_recipient.role = 'super_admin' then raise exception 'The super-admin account isn''t a person.'; end if;

  -- Keeps recognition meaningful: the same badge for the same person, once a month.
  if exists (select 1 from badge_awards
              where badge_id = v_badge.id and recipient_id = v_recipient.id
                and created_at > now() - interval '30 days') then
    raise exception '% already received "%" in the last 30 days.', split_part(v_recipient.full_name, ' ', 1), v_badge.name;
  end if;

  if p_nomination_id is not null then
    select * into v_nom from badge_nominations where id = p_nomination_id for update;
    if not found or v_nom.status <> 'pending' then raise exception 'That nomination is no longer open.'; end if;
    if v_nom.recipient_id <> p_recipient_id or v_nom.badge_id <> p_badge_id then
      raise exception 'The nomination doesn''t match this badge and person.';
    end if;
    if v_nom.nominated_by = v_me then raise exception 'Someone else has to act on your own nomination.'; end if;
  end if;

  insert into badge_awards (badge_id, recipient_id, awarded_by, citation, nominated_by)
  values (v_badge.id, v_recipient.id, v_me, p_citation, v_nom.nominated_by)
  returning id into v_id;

  if p_nomination_id is not null then
    update badge_nominations set status = 'awarded', decided_by = v_me, decided_at = now() where id = p_nomination_id;
  end if;

  insert into notifications (recipient_id, badge_award_id, kind, actor_id)
  values (v_recipient.id, v_id, 'badge_awarded', v_me);
  if v_nom.nominated_by is not null and v_nom.nominated_by <> v_recipient.id then
    insert into notifications (recipient_id, badge_award_id, kind, actor_id)
    values (v_nom.nominated_by, v_id, 'badge_awarded', v_me);
  end if;
  return v_id;
end $$;

create or replace function public.nominate_badge(p_badge_id uuid, p_recipient_id uuid, p_citation text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_me  uuid := me();
  v_id  uuid;
begin
  if v_me is null then raise exception 'Sign in again to continue.' using errcode = 'insufficient_privilege'; end if;
  p_citation := nullif(trim(p_citation), '');
  if p_citation is null or length(p_citation) < 5 then raise exception 'Say in a line what they did.'; end if;
  if length(p_citation) > 300 then raise exception 'Keep it under 300 characters.'; end if;
  if not exists (select 1 from badges where id = p_badge_id and active) then raise exception 'Pick a badge.'; end if;
  if not exists (select 1 from employees where id = p_recipient_id and active and role <> 'super_admin') then
    raise exception 'Pick an active employee.';
  end if;
  if p_recipient_id = v_me then raise exception 'You can''t nominate yourself.'; end if;
  if exists (select 1 from badge_nominations
              where badge_id = p_badge_id and recipient_id = p_recipient_id and nominated_by = v_me and status = 'pending') then
    raise exception 'You have already nominated them for this badge.';
  end if;

  insert into badge_nominations (badge_id, recipient_id, nominated_by, citation)
  values (p_badge_id, p_recipient_id, v_me, p_citation)
  returning id into v_id;

  -- Tell the people who can act on it: their manager, plus HR.
  insert into notifications (recipient_id, kind, actor_id)
  select distinct x.id, 'badge_nominated', v_me
    from (
      select e.manager_id as id from employees e where e.id = p_recipient_id and e.manager_id is not null
      union
      select a.id from employees a where a.role = 'admin'
    ) x
    join employees e on e.id = x.id and e.active
   where x.id <> v_me;
  return v_id;
end $$;

create or replace function public.decline_nomination(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not can_award_badges() then
    raise exception 'Only a manager, HR or the super-admin can decide nominations.' using errcode = 'insufficient_privilege';
  end if;
  update badge_nominations set status = 'declined', decided_by = me(), decided_at = now()
   where id = p_id and status = 'pending';
  if not found then raise exception 'That nomination is no longer open.'; end if;
end $$;

-- ---------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------

create or replace function public.badge_feed(p_limit integer default 30)
returns table (id uuid, badge_name text, icon badge_icon, citation text, created_at timestamptz,
               recipient_id uuid, recipient_name text, recipient_photo text, recipient_designation text,
               awarded_by_name text, nominated_by_name text)
language sql stable set search_path = public as $$
  select a.id, b.name::text, b.icon, a.citation, a.created_at,
         r.id, r.full_name, r.photo_url, r.designation, g.full_name, n.full_name
    from badge_awards a
    join badges b on b.id = a.badge_id
    join employees r on r.id = a.recipient_id
    left join employees g on g.id = a.awarded_by
    left join employees n on n.id = a.nominated_by
   where me() is not null
   order by a.created_at desc
   limit least(greatest(p_limit, 1), 100)
$$;

create or replace function public.badge_wall(p_month date default null)
returns table (recipient_id uuid, recipient_name text, recipient_photo text, awards integer)
language sql stable set search_path = public as $$
  select r.id, r.full_name, r.photo_url, count(*)::integer
    from badge_awards a
    join employees r on r.id = a.recipient_id
   where me() is not null
     and date_trunc('month', a.created_at at time zone 'Asia/Kolkata')
         = date_trunc('month', coalesce(p_month, ist_today())::timestamp)
   group by r.id, r.full_name, r.photo_url
   order by count(*) desc, r.full_name
$$;

revoke execute on function public.can_award_badges() from public, anon;
grant execute on function public.can_award_badges() to authenticated;
revoke execute on function public.award_badge(uuid, uuid, text, uuid) from public, anon;
grant execute on function public.award_badge(uuid, uuid, text, uuid) to authenticated;
revoke execute on function public.nominate_badge(uuid, uuid, text) from public, anon;
grant execute on function public.nominate_badge(uuid, uuid, text) to authenticated;
revoke execute on function public.decline_nomination(uuid) from public, anon;
grant execute on function public.decline_nomination(uuid) to authenticated;
revoke execute on function public.badge_feed(integer) from public, anon;
grant execute on function public.badge_feed(integer) to authenticated;
revoke execute on function public.badge_wall(date) from public, anon;
grant execute on function public.badge_wall(date) to authenticated;

insert into public.feature_flags (key, note) values ('badges', 'M4 badges and recognition') on conflict (key) do nothing;

-- Starter badges HR can rename or switch off.
insert into public.badges (name, icon, description) values
  ('Team player',     'handshake', 'Went out of their way to help the team'),
  ('Client hero',     'star',      'Made a client''s day'),
  ('Bright idea',     'lightbulb', 'Suggested something that made work better'),
  ('Above and beyond','rocket',    'Delivered far more than anyone expected')
on conflict (name) do nothing;

-- The notification list now also describes badge notifications.
drop function public.my_notifications(integer);
create function public.my_notifications(p_limit integer default 50)
returns table (id uuid, kind text, read_at timestamptz, created_at timestamptz, request_id uuid, actor_name text,
               requester_name text, request_kind request_kind, leave_type text, start_date date, end_date date, half half_day,
               expense_id uuid, expense_category expense_category, expense_amount numeric,
               badge_award_id uuid, badge_name text, badge_icon badge_icon)
language sql stable set search_path = public as $$
  select n.id, n.kind, n.read_at, n.created_at, n.request_id,
         a.full_name, coalesce(q.full_name, xe.full_name), r.kind, t.name::text, r.start_date, r.end_date, r.half,
         n.expense_id, x.category, x.amount,
         n.badge_award_id, b.name::text, b.icon
    from notifications n
    left join employees a on a.id = n.actor_id
    left join requests r on r.id = n.request_id
    left join employees q on q.id = r.requester_id
    left join leave_types t on t.id = r.leave_type_id
    left join expense_claims x on x.id = n.expense_id
    left join employees xe on xe.id = x.employee_id
    left join badge_awards w on w.id = n.badge_award_id
    left join badges b on b.id = w.badge_id
   where n.recipient_id = me()
   order by n.created_at desc
   limit least(greatest(p_limit, 1), 200)
$$;
revoke execute on function public.my_notifications(integer) from public, anon;
grant execute on function public.my_notifications(integer) to authenticated;
