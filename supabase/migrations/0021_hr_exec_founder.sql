-- Venxr People: HR exec and founder; who regularises whom (decision-log #16, AC-M1-24…28).
-- * HR exec ('hr_exec', added in 0020) has every HR (admin) right.
-- * The founder is one person the super-admin marks with employees.is_founder.
-- * Regularisation is decided (and corrected) by role of the person it's for:
--     HR (admin)       → super-admin or founder
--     HR exec          → HR or super-admin
--     manager/employee → HR, HR exec or super-admin
--   Nobody does their own. This replaces the HR-only routing from 0019.
-- Roles are compared as text so these bodies don't depend on 0020's new enum value.

-- ---------------------------------------------------------------------------
-- Founder
-- ---------------------------------------------------------------------------

alter table public.employees add column is_founder boolean not null default false;
create unique index employees_one_founder on public.employees ((true)) where is_founder;

-- ---------------------------------------------------------------------------
-- HR exec has HR's rights
-- ---------------------------------------------------------------------------

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(my_role()::text in ('super_admin', 'admin', 'hr_exec'), false)
$$;

create or replace function public.can_award_badges() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(my_role()::text in ('super_admin', 'admin', 'hr_exec', 'manager'), false)
$$;

-- Only the super-admin gives or removes HR rights (admin or HR exec) and marks the founder.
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
  if (tg_op = 'INSERT' and new.role::text in ('admin', 'hr_exec'))
     or (tg_op = 'UPDATE' and new.role is distinct from old.role
         and (old.role::text in ('admin', 'hr_exec') or new.role::text in ('admin', 'hr_exec')))
     or (tg_op = 'DELETE' and old.role::text in ('admin', 'hr_exec')) then
    raise exception 'Only the super-admin can give or remove HR admin or HR exec rights';
  end if;
  if (tg_op = 'INSERT' and new.is_founder)
     or (tg_op = 'UPDATE' and new.is_founder is distinct from old.is_founder) then
    raise exception 'Only the super-admin can mark the founder';
  end if;
  if tg_op = 'UPDATE' and new.auth_user_id is distinct from old.auth_user_id then
    raise exception 'auth_user_id is managed by the system';
  end if;
  return coalesce(new, old);
end $$;

create or replace function public.submit_expense(
  p_category public.expense_category, p_amount numeric, p_date date, p_description text, p_receipt_path text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_me      uuid := me();
  v_manager uuid;
  v_id      uuid;
begin
  if v_me is null then raise exception 'Sign in again to continue.' using errcode = 'insufficient_privilege'; end if;
  p_description := nullif(trim(p_description), '');
  if p_description is null then raise exception 'Say what the expense was for.'; end if;
  if length(p_description) > 500 then raise exception 'Keep the description under 500 characters.'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter the amount in rupees.'; end if;
  if p_amount > 200000 then raise exception 'Claims over ₹2,00,000 need HR directly.'; end if;
  if round(p_amount, 2) <> p_amount then raise exception 'Use at most two decimals (paise).'; end if;
  if p_date is null or p_date > ist_today() then raise exception 'The expense date can''t be in the future.'; end if;
  if p_date < ist_today() - 90 then raise exception 'Claims must be made within 90 days of the expense.'; end if;
  if p_receipt_path is null or split_part(p_receipt_path, '/', 1) <> v_me::text then
    raise exception 'Attach the receipt photo.';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'receipts' and name = p_receipt_path) then
    raise exception 'The receipt upload didn''t finish. Attach it again.';
  end if;

  insert into expense_claims (employee_id, category, amount, expense_date, description, receipt_path)
  values (v_me, p_category, p_amount, p_date, p_description, p_receipt_path)
  returning id into v_id;

  -- Tell whoever can decide: the manager (and their manager if they're on leave), or HR.
  select manager_id into v_manager from employees where id = v_me;
  insert into notifications (recipient_id, expense_id, kind, actor_id)
  select distinct x.id, v_id, 'expense_submitted', v_me
    from (
      select v_manager as id where v_manager is not null
      union
      select m.manager_id from employees m
       where m.id = v_manager and m.manager_id is not null and is_on_leave(v_manager, ist_today())
      union
      select a.id from employees a
       where v_manager is null and a.role::text in ('admin', 'hr_exec', 'super_admin') and a.id <> v_me
    ) x
    join employees e on e.id = x.id and e.active;
  return v_id;
end $$;

create or replace function public.nominate_badge(p_badge_id uuid, p_recipient_id uuid, p_citation text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_me  uuid := me();
  v_id  uuid;
begin
  if v_me is null then raise exception 'Sign in again to continue.' using errcode = 'insufficient_privilege'; end if;
  p_citation := nullif(trim(p_citation), '');
  if p_citation is null or length(p_citation) < 5 then raise exception 'Say in a line what they did.'; end if;
  if length(p_citation) > 300 then raise exception 'Keep it under 300 characters.'; end if;
  if not exists (select 1 from badges where id = p_badge_id and active) then raise exception 'Pick a badge.'; end if;
  if not exists (select 1 from employees where id = p_recipient_id and active and role <> 'super_admin') then
    raise exception 'Pick an active employee.';
  end if;
  if p_recipient_id = v_me then raise exception 'You can''t nominate yourself.'; end if;
  if exists (select 1 from badge_nominations
              where badge_id = p_badge_id and recipient_id = p_recipient_id and nominated_by = v_me and status = 'pending') then
    raise exception 'You have already nominated them for this badge.';
  end if;

  insert into badge_nominations (badge_id, recipient_id, nominated_by, citation)
  values (p_badge_id, p_recipient_id, v_me, p_citation)
  returning id into v_id;

  -- Tell the people who can act on it: their manager, plus HR.
  insert into notifications (recipient_id, kind, actor_id)
  select distinct x.id, 'badge_nominated', v_me
    from (
      select e.manager_id as id from employees e where e.id = p_recipient_id and e.manager_id is not null
      union
      select a.id from employees a where a.role::text in ('admin', 'hr_exec')
    ) x
    join employees e on e.id = x.id and e.active
   where x.id <> v_me;
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Who regularises whom
-- ---------------------------------------------------------------------------

create or replace function public.can_regularise_for(p_actor uuid, p_target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select a.id <> t.id
       and a.active
       and case t.role::text
             when 'admin'       then a.role::text = 'super_admin' or a.is_founder
             when 'hr_exec'     then a.role::text in ('admin', 'super_admin')
             when 'super_admin' then false
             else a.role::text in ('admin', 'hr_exec', 'super_admin')
           end
      from employees a, employees t
     where a.id = p_actor and t.id = p_target
  ), false)
$$;

-- The founder decides HR's regularisations, so they must be able to read them and that day.
alter policy requests_read on public.requests
  using (requester_id = me() or is_admin() or is_in_chain(me(), requester_id)
         or (kind = 'regularisation' and can_regularise_for(me(), requester_id)));
alter policy attendance_read on public.attendance_sessions
  using (employee_id = me() or is_admin() or is_in_chain(me(), employee_id)
         or can_regularise_for(me(), employee_id));

CREATE OR REPLACE FUNCTION public._notify_approvers(p_request_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_requester uuid;
  v_manager   uuid;
  v_kind      request_kind;
begin
  select r.requester_id, e.manager_id, r.kind into v_requester, v_manager, v_kind
    from requests r join employees e on e.id = r.requester_id
   where r.id = p_request_id;

  if v_kind = 'regularisation' then
    insert into notifications (recipient_id, request_id, kind, actor_id)
    select a.id, p_request_id, 'request_submitted', v_requester
      from employees a
     where can_regularise_for(a.id, v_requester);
    return;
  end if;

  insert into notifications (recipient_id, request_id, kind, actor_id)
  select distinct x.id, p_request_id, 'request_submitted', v_requester
    from (
      select v_manager as id where v_manager is not null
      union
      select m.manager_id from employees m
       where m.id = v_manager and m.manager_id is not null and is_on_leave(v_manager, ist_today())
      union
      select a.id from employees a
       where v_manager is null and a.role::text in ('admin', 'hr_exec', 'super_admin') and a.id <> v_requester
    ) x
    join employees e on e.id = x.id and e.active;
end $function$;

CREATE OR REPLACE FUNCTION public.can_decide(p_request_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((
    select r.status = 'pending'
       and me() is not null
       and r.requester_id <> me()
       and case
         when r.kind = 'regularisation' then can_regularise_for(me(), r.requester_id)
         else (
           is_admin()
           or e.manager_id = me()
           or (e.manager_id is not null
               and is_on_leave(e.manager_id, ist_today())
               and is_in_chain(me(), r.requester_id))
         )
       end
      from requests r
      join employees e on e.id = r.requester_id
     where r.id = p_request_id
  ), false)
$function$;

CREATE OR REPLACE FUNCTION public.is_routed_to_me(p_request_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((
    select r.status = 'pending'
       and me() is not null
       and r.requester_id <> me()
       and case
         when r.kind = 'regularisation' then can_regularise_for(me(), r.requester_id)
         else (
           e.manager_id = me()
           or (e.manager_id is not null
               and is_on_leave(e.manager_id, ist_today())
               and is_in_chain(me(), r.requester_id))
           or (e.manager_id is null and is_admin())
         )
       end
      from requests r
      join employees e on e.id = r.requester_id
     where r.id = p_request_id
  ), false)
$function$;

drop function public.reg_approver_role(uuid);

-- decide_request and post_request_message: the founder can open HR's regularisations.
CREATE OR REPLACE FUNCTION public.decide_request(p_request_id uuid, p_approve boolean, p_comment text DEFAULT NULL::text)
 RETURNS request_status
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_me       uuid := me();
  r          requests;
  v_who      text;
  v_bal      leave_balances;
  v_type     text;
  v_status   request_status;
begin
  if v_me is null then
    raise exception 'Sign in again to continue.' using errcode = 'insufficient_privilege';
  end if;
  p_comment := nullif(trim(p_comment), '');
  if p_comment is not null and length(p_comment) > 500 then
    raise exception 'Keep the comment under 500 characters.';
  end if;

  -- Row lock: a second approver waits here, then sees the first decision (no double deduction).
  select * into r from requests where id = p_request_id for update;
  if not found or not (r.requester_id = v_me or is_admin() or is_in_chain(v_me, r.requester_id)
                       or (r.kind = 'regularisation' and can_regularise_for(v_me, r.requester_id))) then
    raise exception 'This request doesn''t exist.';
  end if;

  if r.status = 'cancelled' then
    raise exception 'This request was cancelled.';
  elsif r.status <> 'pending' then
    select full_name into v_who from employees where id = r.decided_by;
    raise exception 'Already % by % on %.', r.status, coalesce(v_who, 'someone'),
      to_char(r.decided_at at time zone 'Asia/Kolkata', 'FMDD Mon "at" HH24:MI');
  end if;

  if not can_decide(r.id) then
    raise exception 'You can''t decide this request.' using errcode = 'insufficient_privilege';
  end if;

  if not p_approve and p_comment is null then
    select split_part(full_name, ' ', 1) into v_who from employees where id = r.requester_id;
    raise exception 'Add a comment so % knows why it was rejected.', v_who;
  end if;

  if p_approve and r.kind = 'leave' then
    select * into v_bal from leave_balances
     where employee_id = r.requester_id and leave_type_id = r.leave_type_id
       and year = extract(year from r.start_date)
     for update;
    if not found or v_bal.remaining < r.days then
      select name into v_type from leave_types where id = r.leave_type_id;
      select split_part(full_name, ' ', 1) into v_who from employees where id = r.requester_id;
      raise exception '% has only % of % left, so this can''t be approved. Reject it, or ask HR to check the balance.',
        v_who, format_days(greatest(coalesce(v_bal.remaining, 0), 0)), v_type;
    end if;
    update leave_balances set used = used + r.days where id = v_bal.id;
  end if;

  v_status := case when p_approve then 'approved'::request_status else 'rejected'::request_status end;
  update requests
     set status = v_status, decided_by = v_me, decision_comment = p_comment, decided_at = now()
   where id = r.id;

  insert into notifications (recipient_id, request_id, kind, actor_id)
  values (r.requester_id, r.id, case when p_approve then 'request_approved' else 'request_rejected' end, v_me);
  -- Nobody else needs to act on it any more.
  update notifications set read_at = now()
   where request_id = r.id and kind = 'request_submitted' and read_at is null;

  return v_status;
end $function$;

CREATE OR REPLACE FUNCTION public.post_request_message(p_request_id uuid, p_body text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_me  uuid := me();
  r     requests;
  v_who text;
begin
  if v_me is null then
    raise exception 'Sign in again to continue.' using errcode = 'insufficient_privilege';
  end if;
  p_body := nullif(trim(p_body), '');
  if p_body is null then raise exception 'Write your message first.'; end if;
  if length(p_body) > 500 then raise exception 'Keep the message under 500 characters.'; end if;

  -- Row lock: keeps awaiting_reply consistent with a decision or a cancel happening at the same time.
  select * into r from requests where id = p_request_id for update;
  if not found or not (r.requester_id = v_me or is_admin() or is_in_chain(v_me, r.requester_id)
                       or (r.kind = 'regularisation' and can_regularise_for(v_me, r.requester_id))) then
    raise exception 'This request doesn''t exist.';
  end if;
  if r.status <> 'pending' then
    raise exception 'This request is already %, so the conversation is closed.', r.status;
  end if;

  if r.requester_id = v_me then
    if not exists (select 1 from request_messages where request_id = r.id and author_id <> v_me) then
      raise exception 'Nobody has asked anything yet. Your reason is already with your manager.';
    end if;

    insert into request_messages (request_id, author_id, body) values (r.id, v_me, p_body);
    update requests set awaiting_reply = false where id = r.id;

    -- Tell everyone who asked (and is still active) that there's an answer.
    insert into notifications (recipient_id, request_id, kind, actor_id)
    select distinct m.author_id, r.id, 'request_reply', v_me
      from request_messages m
      join employees e on e.id = m.author_id and e.active
     where m.request_id = r.id and m.author_id <> v_me;
    update notifications set read_at = now()
     where request_id = r.id and recipient_id = v_me and kind = 'request_question' and read_at is null;
    return 'replied';
  end if;

  if not can_decide(r.id) then
    select split_part(full_name, ' ', 1) into v_who from employees where id = r.requester_id;
    raise exception 'Only the person who approves this request can question %.', v_who
      using errcode = 'insufficient_privilege';
  end if;

  insert into request_messages (request_id, author_id, body) values (r.id, v_me, p_body);
  update requests set awaiting_reply = true where id = r.id;
  insert into notifications (recipient_id, request_id, kind, actor_id)
  values (r.requester_id, r.id, 'request_question', v_me);
  update notifications set read_at = now()
   where request_id = r.id and recipient_id = v_me and kind = 'request_reply' and read_at is null;
  return 'asked';
end $function$;

-- ---------------------------------------------------------------------------
-- HR correction: same who-regularises-whom rule.
-- ---------------------------------------------------------------------------

create or replace function public.hr_regularise(p_employee uuid, p_date date, p_in time, p_out time, p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_me    uuid := me();
  v_emp   employees;
  v_first text;
  v_in    timestamptz;
  v_out   timestamptz;
  v_id    uuid;
begin
  if v_me is null then
    raise exception 'Sign in again to continue.' using errcode = 'insufficient_privilege';
  end if;
  if p_employee = v_me then
    raise exception 'You can''t correct your own attendance. Send a regularisation request instead.';
  end if;

  p_reason := nullif(trim(p_reason), '');
  if p_reason is null then raise exception 'Add a short reason, e.g. "Badge log shows 09:40".'; end if;
  if length(p_reason) > 500 then raise exception 'Keep the reason under 500 characters.'; end if;
  if p_date is null or p_in is null or p_out is null then raise exception 'Pick the date and both times.'; end if;

  -- Row lock: serialises with the employee's own submit_regularisation().
  select * into v_emp from employees where id = p_employee for update;
  if not found or not v_emp.active then raise exception 'That employee isn''t active.'; end if;
  if not can_regularise_for(v_me, p_employee) then
    raise exception '%', case v_emp.role::text
        when 'admin'   then 'Only the founder or the super-admin can correct HR''s attendance.'
        when 'hr_exec' then 'Only HR or the super-admin can correct an HR exec''s attendance.'
        else 'Only HR, an HR exec or the super-admin can correct someone''s attendance.'
      end using errcode = 'insufficient_privilege';
  end if;
  v_first := split_part(v_emp.full_name, ' ', 1);

  if p_date >= ist_today() then raise exception 'You can correct only past days. Today''s attendance is still open.'; end if;
  if p_date < ist_today() - reg_window_days() then
    raise exception 'You can correct only the last % days.', reg_window_days();
  end if;
  if v_emp.joining_date is not null and p_date < v_emp.joining_date then
    raise exception '% joined on %.', v_first, to_char(v_emp.joining_date, 'FMDD Mon YYYY');
  end if;
  if p_out <= p_in then raise exception 'Check-out must be after check-in.'; end if;
  if is_on_leave(p_employee, p_date) then raise exception '% was on approved leave that day.', v_first; end if;

  -- A pending request for the same day is superseded by this correction.
  with superseded as (
    update requests
       set status = 'cancelled', decided_by = v_me, decided_at = now(),
           decision_comment = 'Replaced by HR''s correction.'
     where requester_id = p_employee and kind = 'regularisation'
       and status = 'pending' and start_date = p_date
    returning id)
  update notifications set read_at = now()
   where request_id in (select id from superseded) and kind = 'request_submitted' and read_at is null;

  v_in  := (p_date + p_in) at time zone 'Asia/Kolkata';
  v_out := (p_date + p_out) at time zone 'Asia/Kolkata';

  -- Inserted already approved: the insert trigger replaces the day's sessions.
  insert into requests (kind, requester_id, created_by, status, reason, start_date, end_date, days,
                        reg_check_in_at, reg_check_out_at, decided_by, decided_at)
  values ('regularisation', p_employee, v_me, 'approved', p_reason, p_date, p_date, 1,
          v_in, v_out, v_me, now())
  returning id into v_id;

  insert into notifications (recipient_id, request_id, kind, actor_id)
  values (p_employee, v_id, 'attendance_corrected', v_me);
  return v_id;
end $$;

revoke execute on function public.can_regularise_for(uuid, uuid) from public, anon;
grant execute on function public.can_regularise_for(uuid, uuid) to authenticated;
