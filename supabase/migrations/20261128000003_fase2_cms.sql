-- ============================================================
-- Aliento — Fase 2: CMS y medios
-- Ejecutar en Supabase SQL Editor. Idempotente.
-- ============================================================

-- ------------------------------------------------------------
-- Helper de administrador (security definer evita recursión RLS)
-- ------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

grant execute on function public.is_admin() to anon, authenticated;

-- ------------------------------------------------------------
-- Permisos de tabla: las policies RLS no sustituyen a los grants
-- ------------------------------------------------------------
grant insert, update, delete on public.posts to authenticated;
grant insert, update, delete on public.post_translations to authenticated;
grant insert, update, delete on public.media to authenticated;

-- ------------------------------------------------------------
-- Escritura solo para administradores
-- ------------------------------------------------------------
drop policy if exists "Autor: gestiona sus articulos" on public.posts;
drop policy if exists "Admin: gestiona articulos" on public.posts;
create policy "Admin: gestiona articulos" on public.posts
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Lectura pública: publicados y programados cuya fecha ya llegó.
drop policy if exists "Articulos publicados: lectura" on public.posts;
create policy "Articulos publicos: lectura" on public.posts
  for select
  using (
    status = 'published' or (status = 'scheduled' and published_at <= now())
  );

drop policy if exists "Autor: gestiona traducciones" on public.post_translations;
drop policy if exists "Admin: gestiona traducciones" on public.post_translations;
create policy "Admin: gestiona traducciones" on public.post_translations
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Traducciones publicadas: lectura" on public.post_translations;
create policy "Traducciones publicas: lectura" on public.post_translations
  for select
  using (
    is_published and exists (
      select 1 from public.posts p
      where p.id = post_id
        and (p.status = 'published' or (p.status = 'scheduled' and p.published_at <= now()))
    )
  );

drop policy if exists "Propietario: gestiona medios" on public.media;
drop policy if exists "Admin: gestiona medios" on public.media;
create policy "Admin: gestiona medios" on public.media
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------
-- Tiempo de lectura por traducción
-- ------------------------------------------------------------
alter table public.post_translations
  add column if not exists reading_minutes integer not null default 1;

alter table public.post_translations
  add column if not exists updated_at timestamptz not null default now();

-- ------------------------------------------------------------
-- updated_at automático
-- ------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists posts_set_updated_at on public.posts;
create trigger posts_set_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

drop trigger if exists post_translations_set_updated_at on public.post_translations;
create trigger post_translations_set_updated_at
  before update on public.post_translations
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------
-- Bucket público de medios y sus policies de Storage
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do update set public = true;

drop policy if exists "Medios publicos: lectura" on storage.objects;
create policy "Medios publicos: lectura" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'media');

drop policy if exists "Admin: gestiona objetos media" on storage.objects;
create policy "Admin: gestiona objetos media" on storage.objects
  for all to authenticated
  using (bucket_id = 'media' and public.is_admin())
  with check (bucket_id = 'media' and public.is_admin());
