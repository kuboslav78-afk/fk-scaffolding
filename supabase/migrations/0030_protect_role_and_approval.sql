-- Oprava RLS: bežný používateľ si nesmie sám zmeniť rolu ani schváliť vlastné hodiny.
-- Policy "profiles_update_own" a "work_hours_update_own" obmedzujú riadky, nie stĺpce, preto
-- chránené stĺpce stráži trigger. auth.uid() je null pre service role a SQL editor (správa účtov
-- cez admin klienta a ručné zásahy ostávajú možné).

create or replace function protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not is_admin() then
    raise exception 'Rolu môže meniť len administrátor.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_role on profiles;
create trigger profiles_protect_role
  before update on profiles
  for each row execute function protect_profile_role();

create or replace function protect_work_hours_approval()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.approved, new.approved_by, new.approved_at) is distinct from (old.approved, old.approved_by, old.approved_at)
     and auth.uid() is not null
     and not (is_admin() or is_site_foreman(old.site_id)) then
    raise exception 'Hodiny môže schváliť len administrátor alebo vedúci stavby.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists work_hours_protect_approval on work_hours;
create trigger work_hours_protect_approval
  before update on work_hours
  for each row execute function protect_work_hours_approval();
