-- Doklady pracovníkov (lešenársky preukaz, lekárska prehliadka, BOZP, A1…) s platnosťou.
create table if not exists public.employee_documents (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.profiles(id) on delete cascade,
  doc_type text not null check (doc_type in ('leseni', 'lekarska', 'bozp', 'a1', 'ine')),
  note text,
  valid_until date,
  file_path text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists employee_documents_employee_idx on public.employee_documents (employee_id);

alter table public.employee_documents enable row level security;

-- admin spravuje všetko, pracovník vidí len svoje doklady
create policy "employee_documents_all_admin" on public.employee_documents
  for all using (is_admin()) with check (is_admin());
create policy "employee_documents_select_own" on public.employee_documents
  for select using ((select auth.uid()) = employee_id);

grant select, insert, update, delete on public.employee_documents to authenticated;
grant select, insert, update, delete on public.employee_documents to service_role;

-- súkromný bucket; prístup k súborom len cez server so service role kľúčom (ako order-pdfs)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('employee-docs', 'employee-docs', false, 4194304, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;
