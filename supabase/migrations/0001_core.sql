-- Venxr People — step 1: employees, roles, offices, audit log.
-- Every permission is enforced here (RLS + triggers), not only in the UI.

create extension if not exists citext;

create type public.app_role as enum ('super_admin', 'admin', 'manager', 'employee');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.employees (
  id                  uuid primary key default gen_random_uuid(),
  auth_user_id        uuid unique references auth.users (id) on delete set null,
  email               citext not null unique,
  full_name           text not null,
  photo_url           text,
  designation         text,
  department          text,
  manager_id          uuid references public.employees (id) on delete set null,
  role                public.app_role not null default 'employee',
  joining_date        date,
  phone               text,
  active              boolean not null default true,
  location_consent_at timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint employees_not_own_manager check (manager_id is distinct from id)
);
create index employees_manager_idx on public.employees (manager_id);

create table public.offices (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  latitude   double precision not null check (latitude between -90 and 90),
  longitude  double precision not null check (longitude between -180 and 180),
  radius_m   integer not null default 150 check (radius_m between 25 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.audit_log (
  id         bigint generated always as identity primary key,
  actor_id   uuid references public.employees (id) on delete set null,
  action     text not null,
  entity     text not null,
  entity_id  text,
  details    jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Identity helpers (security definer so they can be used inside RLS policies)
-- ---------------------------------------------------------------------------

create or replace function public.me() returns uuid
language sql stable security definer set search_path = public as $$
  select id from employees where auth_user_id = auth.uid() and active
$$;

create or replace function public.my_role() returns public.app_role
language sql stable security definer set search_path = public as $$
  select role from employees where auth_user_id = auth.uid() and active
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(my_role() in ('super_admin', 'admin'), false)
$$;

create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(my_role() = 'super_admin', false)
$$;

-- True when p_manager sits anywhere above p_employee in the reporting line.
-- UNION (not UNION ALL) stops the walk if the data ever contains a cycle.
create or replace function public.is_in_chain(p_manager uuid, p_employee uuid) returns boolean
language sql stable security definer set search_path = public as $$
  with recursive chain(manager_id) as (
    select manager_id from employees where id = p_employee
    union
    select e.manager_id from employees e join chain c on e.id = c.manager_id
  )
  select p_manager is not null and exists (select 1 from chain where manager_id = p_manager)
$$;

-- Lets the login screen give a clear message before sending an OTP.
create or replace function public.is_registered_email(p_email text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from employees where email = p_email::citext and active)
$$;
grant execute on function public.is_registered_email(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger employees_touch before update on public.employees
  for each row execute function public.touch_updated_at();
create trigger offices_touch before update on public.offices
  for each row execute function public.touch_updated_at();

-- Only people HR has added can sign in: the auth account is linked to the
-- employee row by email, and sign-up fails for anyone else.
create or replace function public.link_auth_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update employees set auth_user_id = new.id
   where email = new.email::citext and active;
  if not found then
    raise exception 'Email % is not registered with Venxr People', new.email;
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.link_auth_user();

-- Admins manage employees, but only a super-admin may grant or change the
-- super-admin role. Direct SQL / service-role scripts (auth.uid() is null) skip this.
create or replace function public.guard_employee_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or is_super_admin() then
    return coalesce(new, old);
  end if;
  if (tg_op <> 'INSERT' and old.role = 'super_admin')
     or (tg_op <> 'DELETE' and new.role = 'super_admin') then
    raise exception 'Only a super-admin can manage super-admin accounts';
  end if;
  if tg_op = 'UPDATE' and new.auth_user_id is distinct from old.auth_user_id then
    raise exception 'auth_user_id is managed by the system';
  end if;
  return coalesce(new, old);
end $$;

create trigger employees_guard before insert or update or delete on public.employees
  for each row execute function public.guard_employee_write();

create or replace function public.write_audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (
    me(),
    lower(tg_op),
    tg_table_name,
    coalesce(new.id, old.id)::text,
    case tg_op
      when 'INSERT' then to_jsonb(new)
      when 'DELETE' then to_jsonb(old)
      else jsonb_build_object('before', to_jsonb(old), 'after', to_jsonb(new))
    end
  );
  return coalesce(new, old);
end $$;

create trigger employees_audit after insert or update or delete on public.employees
  for each row execute function public.write_audit();
create trigger offices_audit after insert or update or delete on public.offices
  for each row execute function public.write_audit();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.employees enable row level security;
alter table public.offices   enable row level security;
alter table public.audit_log enable row level security;

-- The company directory (names, titles, reporting lines) is visible to every
-- signed-in employee; it powers profiles and the org chart.
create policy employees_read on public.employees
  for select to authenticated using (me() is not null);
create policy employees_admin_insert on public.employees
  for insert to authenticated with check (is_admin());
create policy employees_admin_update on public.employees
  for update to authenticated using (is_admin()) with check (is_admin());
create policy employees_admin_delete on public.employees
  for delete to authenticated using (is_admin());

create policy offices_read on public.offices
  for select to authenticated using (me() is not null);
create policy offices_super_admin_write on public.offices
  for all to authenticated using (is_super_admin()) with check (is_super_admin());

create policy audit_admin_read on public.audit_log
  for select to authenticated using (is_admin());
