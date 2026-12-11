-- Pop-up keys can live in the database instead of Vercel environment variables
-- (decision-log #32). push_settings has RLS on and no policy, so only the service key
-- (the /api/push route) reads the private key. Environment variables still win if set.

alter table public.push_settings
  alter column app_url drop not null,
  add column vapid_public_key  text check (vapid_public_key is null or vapid_public_key ~ '^[A-Za-z0-9_-]{80,100}$'),
  add column vapid_private_key text check (vapid_private_key is null or vapid_private_key ~ '^[A-Za-z0-9_-]{40,50}$'),
  add column vapid_subject     text check (vapid_subject is null or vapid_subject ~ '^(mailto:|https://)');

-- From the SQL editor, with the output of `npx web-push generate-vapid-keys`:
--   select public.set_push_keys('<public key>', '<private key>', 'mailto:hr@venxr.com');
create or replace function public.set_push_keys(p_public text, p_private text, p_subject text default 'mailto:hr@venxr.com') returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_super_admin() then
    raise exception 'Only the super-admin can change this' using errcode = 'insufficient_privilege';
  end if;
  insert into push_settings (id, vapid_public_key, vapid_private_key, vapid_subject)
  values (true, trim(p_public), trim(p_private), trim(p_subject))
  on conflict (id) do update
    set vapid_public_key = excluded.vapid_public_key, vapid_private_key = excluded.vapid_private_key,
        vapid_subject = excluded.vapid_subject, updated_at = now();
end $$;
revoke execute on function public.set_push_keys(text, text, text) from public, anon;
grant execute on function public.set_push_keys(text, text, text) to authenticated, service_role;

-- The public key is public (browsers need it to subscribe); the private key never leaves the table.
create or replace function public.push_public_key() returns text
language sql stable security definer set search_path = public as $$
  select vapid_public_key from push_settings where id and me() is not null
$$;
revoke execute on function public.push_public_key() from public, anon;
grant execute on function public.push_public_key() to authenticated;
