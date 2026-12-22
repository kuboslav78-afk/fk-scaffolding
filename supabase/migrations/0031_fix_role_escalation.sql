-- Bezpečnostná oprava.
-- 1) profiles_update_own dovoľovala používateľovi zmeniť si vlastnú rolu na 'admin'.
--    Appka profily upravuje len cez service role, klientská UPDATE politika netreba.
drop policy if exists "profiles_update_own" on public.profiles;

-- 2) zamestnanec si nesmie vložiť už schválené hodiny
drop policy if exists "work_hours_insert" on public.work_hours;
create policy "work_hours_insert" on public.work_hours
  for insert with check (
    (select auth.uid()) = employee_id and (approved = false or is_admin())
  );

-- 3) vedúci stavby nesmie schváliť sám seba
drop policy if exists "work_hours_update_own" on public.work_hours;
create policy "work_hours_update_own" on public.work_hours
  for update
  using (
    ((select auth.uid()) = employee_id and approved = false) or is_admin() or is_site_foreman(site_id)
  )
  with check (
    ((select auth.uid()) = employee_id and approved = false) or is_admin()
    or (is_site_foreman(site_id) and employee_id <> (select auth.uid()))
  );
