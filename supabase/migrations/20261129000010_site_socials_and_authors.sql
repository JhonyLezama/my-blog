-- ============================================================
-- Aliento — Redes sociales y campos de perfil/autor
-- ============================================================

-- Redes sociales en configuración del sitio
alter table public.site_settings
  add column if not exists social_instagram text,
  add column if not exists social_youtube text,
  add column if not exists social_whatsapp text,
  add column if not exists social_facebook text,
  add column if not exists social_spotify text;

-- Campos adicionales en perfiles de autor
alter table public.profiles
  add column if not exists bio text,
  add column if not exists avatar_url text,
  add column if not exists title text;

-- Políticas de lectura en perfiles
alter table public.profiles enable row level security;

drop policy if exists "Perfiles publicos: lectura" on public.profiles;
create policy "Perfiles publicos: lectura" on public.profiles
  for select
  using (true);

drop policy if exists "Usuarios editan su perfil" on public.profiles;
create policy "Usuarios editan su perfil" on public.profiles
  for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Audio opcional en posts
alter table public.posts
  add column if not exists audio_path text,
  add column if not exists audio_title text;
