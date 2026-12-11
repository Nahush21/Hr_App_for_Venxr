-- Venxr People: HR admins manage employees exactly as the super-admin does (decision-log #44).
-- HR admin ('admin') may now also give or remove HR admin and HR exec rights and mark the
-- founder. Unchanged: only the super-admin manages the super-admin account (there is one,
-- 0010), HR exec still sets employee/manager only, and auth_user_id stays system-managed.
-- Replaces the guard from 0021_hr_exec_founder.sql.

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
  if my_role()::text = 'admin' then
    return coalesce(new, old);
  end if;
  if (tg_op = 'INSERT' and new.role::text in ('admin', 'hr_exec'))
     or (tg_op = 'UPDATE' and new.role is distinct from old.role
         and (old.role::text in ('admin', 'hr_exec') or new.role::text in ('admin', 'hr_exec')))
     or (tg_op = 'DELETE' and old.role::text in ('admin', 'hr_exec')) then
    raise exception 'Only HR admin or the super-admin can give or remove HR admin or HR exec rights';
  end if;
  if (tg_op = 'INSERT' and new.is_founder)
     or (tg_op = 'UPDATE' and new.is_founder is distinct from old.is_founder) then
    raise exception 'Only HR admin or the super-admin can mark the founder';
  end if;
  return coalesce(new, old);
end $$;
