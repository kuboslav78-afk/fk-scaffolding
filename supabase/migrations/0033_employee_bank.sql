-- IBAN pracovníkov pre výplaty. Samostatná tabuľka, lebo profiles vidí každý prihlásený.
create table if not exists public.employee_bank (
  employee_id uuid primary key references public.profiles(id) on delete cascade,
  iban text not null,
  updated_at timestamptz not null default now()
);

-- Už vyplatená časť mzdy za mesiac (stĺpec „Vyplatená mzda").
create table if not exists public.payroll_paid (
  employee_id uuid not null references public.profiles(id) on delete cascade,
  month date not null,
  amount numeric(10,2) not null check (amount >= 0),
  primary key (employee_id, month)
);

alter table public.employee_bank enable row level security;
alter table public.payroll_paid enable row level security;

create policy "employee_bank_all_admin" on public.employee_bank
  for all using (is_admin()) with check (is_admin());
create policy "payroll_paid_all_admin" on public.payroll_paid
  for all using (is_admin()) with check (is_admin());

grant select, insert, update, delete on public.employee_bank to authenticated;
grant select, insert, update, delete on public.employee_bank to service_role;
grant select, insert, update, delete on public.payroll_paid to authenticated;
grant select, insert, update, delete on public.payroll_paid to service_role;
