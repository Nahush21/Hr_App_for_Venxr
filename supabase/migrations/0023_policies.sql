-- M6 Policy centre (AC-M6-01…03): HR publishes PDF policies with a title, category and
-- effective date; a new upload becomes the current version and older ones stay readable.

create table public.policies (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (length(trim(title)) between 1 and 120),
  category    text not null check (category in ('leave', 'attendance', 'wfh', 'expenses', 'conduct', 'handbook', 'benefits', 'it', 'other')),
  summary     text check (summary is null or length(summary) <= 300),
  active      boolean not null default true,
  created_by  uuid references public.employees (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
-- Two live policies can't share a title (a new file for the same policy is a new version).
create unique index policies_title_key on public.policies (lower(trim(title))) where active;

create table public.policy_versions (
  id             uuid primary key default gen_random_uuid(),
  policy_id      uuid not null references public.policies (id) on delete cascade,
  version        integer not null check (version > 0),
  file_path      text not null,
  file_size      integer,
  effective_date date not null,
  notes          text check (notes is null or length(notes) <= 300),
  uploaded_by    uuid references public.employees (id) on delete set null,
  uploaded_at    timestamptz not null default now(),
  unique (policy_id, version)
);

alter table public.policies enable row level security;
alter table public.policy_versions enable row level security;

-- Everyone signed in reads; HR also sees withdrawn ones. Writes go through the functions below.
create policy policies_read on public.policies for select to authenticated
  using (me() is not null and (active or is_admin()));
create policy policy_versions_read on public.policy_versions for select to authenticated
  using (me() is not null and exists (select 1 from public.policies p where p.id = policy_id and (p.active or is_admin())));

-- ---------------------------------------------------------------------------
-- Files: private bucket policies/<random>.pdf, PDF only, 10 MB
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('policies', 'policies', false, 10485760, array['application/pdf'])
on conflict (id) do nothing;

create policy policies_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'policies' and is_admin());
create policy policies_file_read on storage.objects for select to authenticated
  using (bucket_id = 'policies' and me() is not null);

-- ---------------------------------------------------------------------------
-- Publish: a new policy (p_policy null) or a new version of an existing one
-- ---------------------------------------------------------------------------
create or replace function public.publish_policy(
  p_policy    uuid,
  p_title     text,
  p_category  text,
  p_summary   text,
  p_effective date,
  p_path      text,
  p_notes     text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id      uuid := p_policy;
  v_version integer;
  v_size    integer;
begin
  -- Scripts and the SQL editor (no signed-in user) may publish; in the app only HR.
  if auth.uid() is not null and not is_admin() then
    raise exception 'Only HR can publish policies' using errcode = 'insufficient_privilege';
  end if;
  if p_effective is null then
    raise exception 'Add the date the policy takes effect';
  end if;
  select (o.metadata ->> 'size')::integer into v_size
    from storage.objects o where o.bucket_id = 'policies' and o.name = p_path;
  if not found then
    raise exception 'Upload the PDF first';
  end if;

  if v_id is null then
    insert into policies (title, category, summary, created_by)
    values (trim(p_title), p_category, nullif(trim(coalesce(p_summary, '')), ''), me())
    returning id into v_id;
    v_version := 1;
  else
    update policies
       set title    = coalesce(nullif(trim(coalesce(p_title, '')), ''), title),
           category = coalesce(p_category, category),
           summary  = case when p_summary is null then summary else nullif(trim(p_summary), '') end,
           active   = true,
           updated_at = now()
     where id = v_id;
    if not found then
      raise exception 'Policy not found';
    end if;
    select coalesce(max(version), 0) + 1 into v_version from policy_versions where policy_id = v_id;
  end if;

  insert into policy_versions (policy_id, version, file_path, file_size, effective_date, notes, uploaded_by)
  values (v_id, v_version, p_path, v_size, p_effective, nullif(trim(coalesce(p_notes, '')), ''), me());
  return v_id;
end $$;

-- Withdraw (hide from employees) or bring back. Files and versions are kept.
create or replace function public.set_policy_active(p_policy uuid, p_active boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then
    raise exception 'Only HR can withdraw policies' using errcode = 'insufficient_privilege';
  end if;
  update policies set active = p_active, updated_at = now() where id = p_policy;
  if not found then
    raise exception 'Policy not found';
  end if;
end $$;

revoke execute on function public.publish_policy(uuid, text, text, text, date, text, text) from public, anon;
grant execute on function public.publish_policy(uuid, text, text, text, date, text, text) to authenticated, service_role;
revoke execute on function public.set_policy_active(uuid, boolean) from public, anon;
grant execute on function public.set_policy_active(uuid, boolean) to authenticated;
