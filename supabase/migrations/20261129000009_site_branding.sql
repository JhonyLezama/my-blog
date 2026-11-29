-- ============================================================
-- Configuración visual del sitio (logo y favicon)
-- ============================================================

create table if not exists public.site_settings (
  id text primary key default 'default',
  logo_path text,
  favicon_path text,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;

drop policy if exists "Lectura publica de site_settings" on public.site_settings;
create policy "Lectura publica de site_settings"
  on public.site_settings
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins editan site_settings" on public.site_settings;
create policy "Admins editan site_settings"
  on public.site_settings
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.site_settings to anon, authenticated;
grant insert, update on public.site_settings to authenticated;

insert into public.site_settings (id, logo_path, favicon_path)
values ('default', null, null)
on conflict (id) do nothing;
