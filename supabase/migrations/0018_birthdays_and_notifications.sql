-- Birthdays, Payslip notifications, Missed-punch reminders, and cross-question previews in my_notifications().

alter table public.employees
  add column if not exists date_of_birth date;

alter table public.notifications
  add column if not exists event_date date,
  add column if not exists detail text;

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind = any (array[
  'request_submitted',
  'request_approved',
  'request_rejected',
  'request_question',
  'request_reply',
  'expense_submitted',
  'expense_approved',
  'expense_rejected',
  'expense_paid',
  'badge_awarded',
  'badge_nominated',
  'birthday_today',
  'payslip_published',
  'salary_window_open',
  'missed_punch_reminder'
]));

create unique index if not exists notifications_daily_event_uidx
  on public.notifications (
    recipient_id,
    kind,
    coalesce(actor_id, '00000000-0000-0000-0000-000000000000'::uuid),
    event_date
  )
  where event_date is not null;

-- Trigger: notify employee whenever HR/super-admin creates or updates their payslip.
create or replace function public._notify_payslip_published()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := coalesce(new.created_by, me());
begin
  insert into public.notifications (recipient_id, kind, actor_id, event_date, detail)
  values (new.employee_id, 'payslip_published', v_actor, current_date, new.pay_month)
  on conflict (recipient_id, kind, (coalesce(actor_id, '00000000-0000-0000-0000-000000000000'::uuid)), event_date)
  where event_date is not null
  do update set detail = excluded.detail, read_at = null, created_at = now();
  return new;
end $$;

drop trigger if exists payslips_notify_published on public.payslips;
create trigger payslips_notify_published
  after insert or update on public.payslips
  for each row execute function public._notify_payslip_published();

-- Idempotent daily sync for the signed-in employee: team birthdays today, payroll 25th-5th unlock, and unresolved missed punches.
create or replace function public.sync_my_notifications()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := me();
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_day int := extract(day from v_today)::int;
  v_window_start date;
begin
  if v_me is null then
    return;
  end if;

  -- 1. Active team birthdays falling on today's month + day (IST)
  insert into public.notifications (recipient_id, kind, actor_id, event_date, detail)
  select v_me, 'birthday_today', e.id, v_today, e.full_name
    from public.employees e
   where e.active = true
     and e.date_of_birth is not null
     and extract(month from e.date_of_birth) = extract(month from v_today)
     and extract(day from e.date_of_birth) = extract(day from v_today)
  on conflict do nothing;

  -- 2. Monthly 25th-5th salary & payslips visibility reminder (once per payout window)
  if public.is_payslip_window_open()
     and (
       exists (select 1 from public.employee_salaries where employee_id = v_me)
       or exists (select 1 from public.payslips where employee_id = v_me)
     ) then
    v_window_start := case
      when v_day >= 25 then date_trunc('month', v_today)::date + 24
      else (date_trunc('month', v_today) - interval '1 month')::date + 24
    end;
    insert into public.notifications (recipient_id, kind, actor_id, event_date, detail)
    values (v_me, 'salary_window_open', null, v_window_start, to_char(v_window_start, 'YYYY-MM'))
    on conflict do nothing;
  end if;

  -- 3. Unresolved missed-punch sessions in the past 7 days that do not yet have a pending regularisation request
  insert into public.notifications (recipient_id, kind, actor_id, event_date, detail)
  select v_me, 'missed_punch_reminder', null, s.work_date, s.work_date::text
    from public.attendance_sessions s
   where s.employee_id = v_me
     and s.status = 'missed_punch'
     and s.work_date >= v_today - 7
     and not exists (
       select 1
         from public.requests r
        where r.requester_id = v_me
          and r.kind = 'regularisation'
          and r.status = 'pending'
          and r.start_date = s.work_date
     )
  on conflict do nothing;
end $$;

revoke execute on function public.sync_my_notifications() from public, anon;
grant execute on function public.sync_my_notifications() to authenticated;

-- Update my_notifications() to also expose event_date, detail, and latest cross-question snippet for request_question/request_reply.
drop function if exists public.my_notifications(integer);
create function public.my_notifications(p_limit integer default 50)
returns table (
  id uuid,
  kind text,
  read_at timestamptz,
  created_at timestamptz,
  request_id uuid,
  actor_id uuid,
  actor_name text,
  requester_name text,
  request_kind request_kind,
  leave_type text,
  start_date date,
  end_date date,
  half half_day,
  expense_id uuid,
  expense_category expense_category,
  expense_amount numeric,
  badge_award_id uuid,
  badge_name text,
  badge_icon badge_icon,
  event_date date,
  detail text,
  question_body text
)
language sql stable set search_path = public as $$
  select n.id,
         n.kind,
         n.read_at,
         n.created_at,
         n.request_id,
         n.actor_id,
         a.full_name,
         coalesce(q.full_name, xe.full_name),
         r.kind,
         t.name::text,
         r.start_date,
         r.end_date,
         r.half,
         n.expense_id,
         x.category,
         x.amount,
         n.badge_award_id,
         b.name::text,
         b.icon,
         n.event_date,
         n.detail,
         case
           when n.request_id is not null and n.kind in ('request_question', 'request_reply') then (
             select m.body
               from public.request_messages m
              where m.request_id = n.request_id
              order by m.created_at desc
              limit 1
           )
           else null
         end
    from public.notifications n
    left join public.employees a on a.id = n.actor_id
    left join public.requests r on r.id = n.request_id
    left join public.employees q on q.id = r.requester_id
    left join public.leave_types t on t.id = r.leave_type_id
    left join public.expense_claims x on x.id = n.expense_id
    left join public.employees xe on xe.id = x.employee_id
    left join public.badge_awards w on w.id = n.badge_award_id
    left join public.badges b on b.id = w.badge_id
   where n.recipient_id = me()
   order by n.created_at desc
   limit least(greatest(p_limit, 1), 200)
$$;
revoke execute on function public.my_notifications(integer) from public, anon;
grant execute on function public.my_notifications(integer) to authenticated;
