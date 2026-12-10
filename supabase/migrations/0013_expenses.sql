-- Venxr People — M5 Expense claims.
-- Submit a claim with a receipt → the manager approves (same routing as leave) →
-- HR / Finance marks it paid. Status: submitted → approved → paid, or rejected
-- (with a reason) / cancelled (by the claimant while still submitted).
-- Receipts live in a private Storage bucket; nobody outside the claimant's reporting
-- line or HR can read them. Every write goes through the RPCs below.

create type public.expense_category as enum ('travel', 'client_meeting', 'meals', 'supplies', 'internet_phone', 'other');
create type public.expense_status as enum ('submitted', 'approved', 'rejected', 'paid', 'cancelled');

create table public.expense_claims (
  id                uuid primary key default gen_random_uuid(),
  employee_id       uuid not null references public.employees (id) on delete cascade,
  category          public.expense_category not null,
  amount            numeric(10, 2) not null check (amount > 0 and amount <= 200000),
  expense_date      date not null,
  description       text not null check (length(trim(description)) between 1 and 500),
  receipt_path      text not null,
  status            public.expense_status not null default 'submitted',
  decided_by        uuid references public.employees (id) on delete set null,
  decided_at        timestamptz,
  decision_comment  text check (decision_comment is null or length(decision_comment) <= 500),
  paid_by           uuid references public.employees (id) on delete set null,
  paid_at           timestamptz,
  payment_reference text check (payment_reference is null or length(payment_reference) <= 100),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint expense_reject_has_reason check (status <> 'rejected' or coalesce(length(trim(decision_comment)), 0) > 0),
  constraint expense_paid_after_approval check ((status = 'paid') = (paid_at is not null))
);
create index expense_claims_employee_idx on public.expense_claims (employee_id, created_at desc);
create index expense_claims_status_idx on public.expense_claims (status, expense_date);

create trigger expense_claims_touch before update on public.expense_claims
  for each row execute function public.touch_updated_at();
create trigger expense_claims_audit after insert or update or delete on public.expense_claims
  for each row execute function public.write_audit();

alter table public.expense_claims enable row level security;
create policy expense_claims_read on public.expense_claims
  for select to authenticated using (employee_id = me() or is_admin() or is_in_chain(me(), employee_id));
revoke all on public.expense_claims from anon;
revoke insert, update, delete, truncate, references, trigger on public.expense_claims from authenticated;
grant select on public.expense_claims to authenticated;
grant all on public.expense_claims to service_role;

-- Notifications can point at a claim, with four new kinds.
alter table public.notifications add column expense_id uuid references public.expense_claims (id) on delete cascade;
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind = any (array[
  'request_submitted', 'request_approved', 'request_rejected', 'request_question', 'request_reply',
  'expense_submitted', 'expense_approved', 'expense_rejected', 'expense_paid']));

-- ---------------------------------------------------------------------------
-- Receipts: private bucket, folder per employee: receipts/<employee id>/<file>
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy receipts_upload_own on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = me()::text);
create policy receipts_read on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and exists (
    select 1 from public.employees e
     where e.id::text = (storage.foldername(name))[1]
       and (e.id = me() or is_admin() or is_in_chain(me(), e.id))));

-- ---------------------------------------------------------------------------
-- Routing: same rule as leave (direct manager; skip-level if they're on leave today;
-- HR always; HR for people with no manager). Never your own claim.
-- ---------------------------------------------------------------------------
create or replace function public.can_decide_expense(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select x.status = 'submitted'
       and me() is not null
       and x.employee_id <> me()
       and (is_admin()
            or e.manager_id = me()
            or (e.manager_id is not null and is_on_leave(e.manager_id, ist_today()) and is_in_chain(me(), x.employee_id)))
      from expense_claims x join employees e on e.id = x.employee_id
     where x.id = p_id), false)
$$;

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
      select a.id from employees a where v_manager is null and a.role in ('admin', 'super_admin') and a.id <> v_me
    ) x
    join employees e on e.id = x.id and e.active;
  return v_id;
end $$;

create or replace function public.decide_expense(p_id uuid, p_approve boolean, p_comment text default null)
returns public.expense_status language plpgsql security definer set search_path = public as $$
declare
  v_me     uuid := me();
  x        expense_claims;
  v_status expense_status;
begin
  if v_me is null then raise exception 'Sign in again to continue.' using errcode = 'insufficient_privilege'; end if;
  p_comment := nullif(trim(p_comment), '');
  if p_comment is not null and length(p_comment) > 500 then raise exception 'Keep the comment under 500 characters.'; end if;

  select * into x from expense_claims where id = p_id for update;
  if not found or not (x.employee_id = v_me or is_admin() or is_in_chain(v_me, x.employee_id)) then
    raise exception 'This claim doesn''t exist.';
  end if;
  if x.status <> 'submitted' then raise exception 'This claim is already %.', x.status; end if;
  if not can_decide_expense(x.id) then
    raise exception 'You can''t decide this claim.' using errcode = 'insufficient_privilege';
  end if;
  if not p_approve and p_comment is null then raise exception 'Add a reason so they know why it was rejected.'; end if;

  v_status := case when p_approve then 'approved'::expense_status else 'rejected'::expense_status end;
  update expense_claims set status = v_status, decided_by = v_me, decided_at = now(), decision_comment = p_comment where id = x.id;
  insert into notifications (recipient_id, expense_id, kind, actor_id)
  values (x.employee_id, x.id, case when p_approve then 'expense_approved' else 'expense_rejected' end, v_me);
  update notifications set read_at = now() where expense_id = x.id and kind = 'expense_submitted' and read_at is null;
  return v_status;
end $$;

-- HR / Finance pays approved claims.
create or replace function public.mark_expense_paid(p_id uuid, p_reference text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  x expense_claims;
begin
  if not is_admin() then raise exception 'Only HR / Finance can mark claims paid.' using errcode = 'insufficient_privilege'; end if;
  p_reference := nullif(trim(p_reference), '');
  select * into x from expense_claims where id = p_id for update;
  if not found then raise exception 'This claim doesn''t exist.'; end if;
  if x.status <> 'approved' then raise exception 'Only approved claims can be paid (this one is %).', x.status; end if;
  if x.employee_id = me() then raise exception 'Someone else has to pay your own claim.'; end if;
  update expense_claims set status = 'paid', paid_by = me(), paid_at = now(), payment_reference = p_reference where id = x.id;
  insert into notifications (recipient_id, expense_id, kind, actor_id) values (x.employee_id, x.id, 'expense_paid', me());
end $$;

create or replace function public.cancel_expense(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  x expense_claims;
begin
  select * into x from expense_claims where id = p_id for update;
  if not found or x.employee_id is distinct from me() then raise exception 'This claim doesn''t exist or isn''t yours.'; end if;
  if x.status <> 'submitted' then raise exception 'Only claims still waiting for approval can be cancelled.'; end if;
  update expense_claims set status = 'cancelled' where id = x.id;
  update notifications set read_at = now() where expense_id = x.id and kind = 'expense_submitted' and read_at is null;
end $$;

-- Claims waiting for the caller's decision (same routing as approval_inbox('mine')).
create or replace function public.expense_inbox()
returns table (id uuid, employee_id uuid, employee_name text, photo_url text, category expense_category,
               amount numeric, expense_date date, description text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select x.id, e.id, e.full_name, e.photo_url, x.category, x.amount, x.expense_date, x.description, x.created_at
    from expense_claims x join employees e on e.id = x.employee_id
   where x.status = 'submitted'
     and me() is not null and x.employee_id <> me()
     and (e.manager_id = me()
          or (e.manager_id is not null and is_on_leave(e.manager_id, ist_today()) and is_in_chain(me(), x.employee_id))
          or (e.manager_id is null and is_admin()))
   order by x.created_at
$$;

-- The notification list now also describes expense notifications.
drop function public.my_notifications(integer);
create function public.my_notifications(p_limit integer default 50)
returns table (id uuid, kind text, read_at timestamptz, created_at timestamptz, request_id uuid, actor_name text,
               requester_name text, request_kind request_kind, leave_type text, start_date date, end_date date, half half_day,
               expense_id uuid, expense_category expense_category, expense_amount numeric)
language sql stable set search_path = public as $$
  select n.id, n.kind, n.read_at, n.created_at, n.request_id,
         a.full_name, coalesce(q.full_name, xe.full_name), r.kind, t.name::text, r.start_date, r.end_date, r.half,
         n.expense_id, x.category, x.amount
    from notifications n
    left join employees a on a.id = n.actor_id
    left join requests r on r.id = n.request_id
    left join employees q on q.id = r.requester_id
    left join leave_types t on t.id = r.leave_type_id
    left join expense_claims x on x.id = n.expense_id
    left join employees xe on xe.id = x.employee_id
   where n.recipient_id = me()
   order by n.created_at desc
   limit least(greatest(p_limit, 1), 200)
$$;

insert into public.feature_flags (key, note) values ('expenses', 'M5 expense claims') on conflict (key) do nothing;

revoke execute on function public.can_decide_expense(uuid) from public, anon;
grant execute on function public.can_decide_expense(uuid) to authenticated;
revoke execute on function public.submit_expense(public.expense_category, numeric, date, text, text) from public, anon;
grant execute on function public.submit_expense(public.expense_category, numeric, date, text, text) to authenticated;
revoke execute on function public.decide_expense(uuid, boolean, text) from public, anon;
grant execute on function public.decide_expense(uuid, boolean, text) to authenticated;
revoke execute on function public.mark_expense_paid(uuid, text) from public, anon;
grant execute on function public.mark_expense_paid(uuid, text) to authenticated;
revoke execute on function public.cancel_expense(uuid) from public, anon;
grant execute on function public.cancel_expense(uuid) to authenticated;
revoke execute on function public.expense_inbox() from public, anon;
grant execute on function public.expense_inbox() to authenticated;
revoke execute on function public.my_notifications(integer) from public, anon;
grant execute on function public.my_notifications(integer) to authenticated;
