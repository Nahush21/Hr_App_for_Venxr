-- Any @venxr.tech Google account can sign in, even if HR hasn't added it yet.
--
-- Before: link_auth_user (0001) rejected every new auth user whose email wasn't
-- an active employee. Now, for a first Google sign-in from @venxr.tech, it
-- creates a basic employee (role 'employee', no manager) that HR can complete later.
--
-- Still blocked:
--   * other domains;
--   * email/password sign-ups that HR didn't add (typing an address proves nothing;
--     Google sign-in proves the person owns the account);
--   * employees HR deactivated (their row exists with active = false).

create or replace function public.link_auth_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta   jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  google boolean := coalesce(new.raw_app_meta_data ->> 'provider', '') = 'google'
                    or coalesce(new.raw_app_meta_data -> 'providers', '[]'::jsonb) ? 'google';
begin
  update employees set auth_user_id = new.id
   where email = new.email::citext and active;
  if found then
    return new;
  end if;

  if google
     and lower(new.email) like '%@venxr.tech'
     and not exists (select 1 from employees where email = new.email::citext) then
    insert into employees (auth_user_id, email, full_name, photo_url, role)
    values (
      new.id,
      new.email,
      coalesce(nullif(trim(meta ->> 'full_name'), ''), nullif(trim(meta ->> 'name'), ''), split_part(new.email, '@', 1)),
      coalesce(meta ->> 'avatar_url', meta ->> 'picture'),
      'employee'
    );
    return new;
  end if;

  raise exception 'Email % is not registered with Venxr People', new.email;
end $$;
