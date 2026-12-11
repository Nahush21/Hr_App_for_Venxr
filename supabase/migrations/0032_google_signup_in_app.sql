-- Google sign-up failed in production with "Database error saving new user": creating the
-- employee inside this auth trigger (0029/0031) works when run directly but not when
-- Supabase Auth inserts the user. The trigger now only lets @venxr.tech / @venxr.io
-- accounts through; /auth/callback creates the employee after Google has verified the
-- sign-in (server-side, service role). Keep the domain list in sync with src/lib/auth.ts.
--
-- Still rejected here: other domains, and emails of employees HR deactivated.
-- An @venxr.tech / @venxr.io auth user without an employee row can't use the app
-- (requireEmployee sends them to /auth/not-registered), so a password sign-up can't get in.

create or replace function public.link_auth_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update employees set auth_user_id = new.id
   where email = new.email::citext and active;
  if found then
    return new;
  end if;

  if lower(split_part(new.email, '@', 2)) in ('venxr.tech', 'venxr.io')
     and not exists (select 1 from employees where email = new.email::citext) then
    return new;
  end if;

  raise exception 'Email % is not registered with Venxr People', new.email;
end $$;
