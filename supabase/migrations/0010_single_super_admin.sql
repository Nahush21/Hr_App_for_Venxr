-- Venxr People: there is exactly one super-admin, a standalone account outside the
-- reporting tree. The database refuses a second active one, whoever tries.
-- To hand the role over: deactivate or demote the current one first, then promote.

create unique index employees_one_super_admin on public.employees ((true))
  where role = 'super_admin' and active;
