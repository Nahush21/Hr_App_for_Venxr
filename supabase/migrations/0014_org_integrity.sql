-- Venxr People — S8: keep the reporting tree valid when HR edits it in the app.
-- AC-M7-04: a manager change that would create a loop (A → B → A) is refused.
-- Deactivating someone who still has active reports is refused too, otherwise their
-- reports' requests would route to a person who can no longer sign in.

create or replace function public.guard_reporting_tree() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  n integer;
begin
  if new.manager_id is not null and (tg_op = 'INSERT' or new.manager_id is distinct from old.manager_id) then
    if new.manager_id = new.id or is_in_chain(new.id, new.manager_id) then
      raise exception 'That would make a loop: % already manages (directly or indirectly) the new manager.', new.full_name
        using errcode = 'check_violation';
    end if;
    if not exists (select 1 from employees where id = new.manager_id and active) then
      raise exception 'The new manager isn''t an active employee.' using errcode = 'check_violation';
    end if;
  end if;

  if tg_op = 'UPDATE' and old.active and not new.active then
    select count(*) into n from employees where manager_id = new.id and active;
    if n > 0 then
      raise exception 'Move % report(s) of % to another manager before deactivating them.', n, new.full_name
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;

create trigger employees_reporting_tree before insert or update of manager_id, active on public.employees
  for each row execute function public.guard_reporting_tree();
revoke execute on function public.guard_reporting_tree() from public, anon, authenticated;
