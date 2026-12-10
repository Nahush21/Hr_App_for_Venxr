-- Salary & Payslips (admin/HR always have access; employees can view own salary & payslips on IST days 25..31 and 1..5).

create or replace function public.is_payslip_window_open(ts timestamptz default now())
returns boolean
language sql
stable
as $$
  select extract(day from (ts at time zone 'Asia/Kolkata')) >= 25
      or extract(day from (ts at time zone 'Asia/Kolkata')) <= 5;
$$;

create table if not exists public.employee_salaries (
  employee_id uuid primary key references public.employees(id) on delete cascade,
  monthly_ctc numeric(12, 2) not null check (monthly_ctc >= 0),
  basic_pay   numeric(12, 2) not null default 0 check (basic_pay >= 0),
  hra         numeric(12, 2) not null default 0 check (hra >= 0),
  allowances  numeric(12, 2) not null default 0 check (allowances >= 0),
  deductions  numeric(12, 2) not null default 0 check (deductions >= 0),
  updated_by  uuid references public.employees(id) on delete set null,
  updated_at  timestamptz not null default now()
);

create table if not exists public.payslips (
  id          uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  pay_month   text not null check (pay_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  gross_pay   numeric(12, 2) not null check (gross_pay >= 0),
  deductions  numeric(12, 2) not null default 0 check (deductions >= 0),
  net_pay     numeric(12, 2) not null check (net_pay >= 0),
  paid_on     date,
  notes       text,
  created_by  uuid references public.employees(id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (employee_id, pay_month)
);

create index if not exists idx_payslips_employee_month
  on public.payslips (employee_id, pay_month desc);

alter table public.employee_salaries enable row level security;
alter table public.payslips enable row level security;

drop policy if exists "Salaries: admin or employee in 25-5 window" on public.employee_salaries;
create policy "Salaries: admin or employee in 25-5 window"
  on public.employee_salaries
  for select
  to authenticated
  using (
    public.is_admin()
    or (employee_id = public.me() and public.is_payslip_window_open())
  );

drop policy if exists "Salaries: admins manage" on public.employee_salaries;
create policy "Salaries: admins manage"
  on public.employee_salaries
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Payslips: admin or employee in 25-5 window" on public.payslips;
create policy "Payslips: admin or employee in 25-5 window"
  on public.payslips
  for select
  to authenticated
  using (
    public.is_admin()
    or (employee_id = public.me() and public.is_payslip_window_open())
  );

drop policy if exists "Payslips: admins manage" on public.payslips;
create policy "Payslips: admins manage"
  on public.payslips
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
