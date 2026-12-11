-- Google self sign-up (0029) now also accepts @venxr.io, alongside @venxr.tech.
-- Keep the domain list in sync with ALLOWED_GOOGLE_DOMAINS in src/lib/auth.ts.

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
     and lower(split_part(new.email, '@', 2)) in ('venxr.tech', 'venxr.io')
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
