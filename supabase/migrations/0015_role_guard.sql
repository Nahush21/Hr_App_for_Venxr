-- Venxr People: only the super-admin configures roles (brief §3, "Configure company,
-- office geofences, roles"). HR can mark people as employee or manager; granting or
-- removing HR-admin (or super-admin) rights is the super-admin's alone.
-- Replaces the guard from 0001_core.sql, keeping its existing rules.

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
  if (tg_op = 'INSERT' and new.role = 'admin')
     or (tg_op = 'UPDATE' and new.role is distinct from old.role and 'admin' in (old.role, new.role))
     or (tg_op = 'DELETE' and old.role = 'admin') then
    raise exception 'Only the super-admin can give or remove HR admin rights';
  end if;
  if tg_op = 'UPDATE' and new.auth_user_id is distinct from old.auth_user_id then
    raise exception 'auth_user_id is managed by the system';
  end if;
  return coalesce(new, old);
end $$;
