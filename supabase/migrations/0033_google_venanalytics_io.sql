-- Company domains for sign-up are now @venxr.tech and @venanalytics.io (venxr.io dropped).
-- Same rule as 0032; keep the list in sync with ALLOWED_GOOGLE_DOMAINS in src/lib/auth.ts.

create or replace function public.link_auth_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update employees set auth_user_id = new.id
   where email = new.email::citext and active;
  if found then
    return new;
  end if;

  if lower(split_part(new.email, '@', 2)) in ('venxr.tech', 'venanalytics.io')
     and not exists (select 1 from employees where email = new.email::citext) then
    return new;
  end if;

  raise exception 'Email % is not registered with Venxr People', new.email;
end $$;
