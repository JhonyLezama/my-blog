-- ============================================================
-- Aliento — Fase 1: modelo de datos público
-- Ejecutar en Supabase SQL Editor (o con supabase db push).
-- ============================================================

-- ------------------------------------------------------------
-- Categorías
-- ------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_es text not null,
  name_en text not null,
  description_es text,
  description_en text,
  created_at timestamptz not null default now()
);

alter table public.categories enable row level security;

drop policy if exists "Categorias publicas: lectura" on public.categories;
create policy "Categorias publicas: lectura" on public.categories
  for select using (true);

grant select on public.categories to anon, authenticated;

insert into public.categories (slug, name_es, name_en) values
  ('devocional', 'Devocional', 'Devotional'),
  ('salud', 'Salud', 'Health'),
  ('testimonios', 'Testimonios', 'Testimonies'),
  ('analisis', 'Análisis', 'Analysis'),
  ('aprendizajes', 'Aprendizajes', 'Lessons learned')
on conflict (slug) do nothing;

-- ------------------------------------------------------------
-- Artículos
-- ------------------------------------------------------------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  status text not null default 'draft'
    check (status in ('draft', 'scheduled', 'published', 'archived')),
  featured boolean not null default false,
  cover_path text,
  cover_alt text,
  published_at timestamptz,
  scheduled_for timestamptz,
  likes_count integer not null default 0,
  comments_count integer not null default 0,
  reading_minutes integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists posts_status_published_idx
  on public.posts (status, published_at desc);

alter table public.posts enable row level security;

drop policy if exists "Articulos publicados: lectura" on public.posts;
create policy "Articulos publicados: lectura" on public.posts
  for select using (status = 'published');

drop policy if exists "Autor: gestiona sus articulos" on public.posts;
create policy "Autor: gestiona sus articulos" on public.posts
  for all using (auth.uid() = author_id) with check (auth.uid() = author_id);

grant select on public.posts to anon, authenticated;

-- ------------------------------------------------------------
-- Traducciones de artículos
-- ------------------------------------------------------------
create table if not exists public.post_translations (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  locale text not null check (locale in ('es', 'en')),
  title text not null,
  slug text not null,
  excerpt text,
  content_json jsonb,
  content_html text not null default '',
  seo_title text,
  seo_description text,
  og_image_path text,
  is_published boolean not null default false,
  unique (post_id, locale),
  unique (locale, slug)
);

alter table public.post_translations enable row level security;

drop policy if exists "Traducciones publicadas: lectura" on public.post_translations;
create policy "Traducciones publicadas: lectura" on public.post_translations
  for select using (
    is_published and exists (
      select 1 from public.posts p
      where p.id = post_id and p.status = 'published'
    )
  );

drop policy if exists "Autor: gestiona traducciones" on public.post_translations;
create policy "Autor: gestiona traducciones" on public.post_translations
  for all using (
    exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())
  ) with check (
    exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())
  );

grant select on public.post_translations to anon, authenticated;

-- ------------------------------------------------------------
-- Medios
-- ------------------------------------------------------------
create table if not exists public.media (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  bucket text not null default 'media',
  path text not null,
  alt_text text,
  mime_type text not null,
  width integer,
  height integer,
  size_bytes integer not null,
  variants jsonb not null default '{}'::jsonb,
  hash text,
  created_at timestamptz not null default now()
);

alter table public.media enable row level security;

drop policy if exists "Medios: lectura publica" on public.media;
create policy "Medios: lectura publica" on public.media
  for select using (true);

drop policy if exists "Propietario: gestiona medios" on public.media;
create policy "Propietario: gestiona medios" on public.media
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

grant select on public.media to anon, authenticated;

-- ------------------------------------------------------------
-- Versículo del día
-- ------------------------------------------------------------
create table if not exists public.verses (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  locale text not null check (locale in ('es', 'en')),
  reference text not null,
  text text not null,
  unique (date, locale)
);

alter table public.verses enable row level security;

drop policy if exists "Versiculos: lectura publica" on public.verses;
create policy "Versiculos: lectura publica" on public.verses
  for select using (true);

grant select on public.verses to anon, authenticated;

-- ------------------------------------------------------------
-- Permisos de profiles (necesario para el panel /admin)
-- ------------------------------------------------------------
grant select, update on public.profiles to authenticated;
grant select on public.profiles to anon;
