-- ============================================================
-- Aliento — Fase 3, corte A: comentarios y moderación
-- Ejecutar en Supabase SQL Editor (o con supabase db push).
-- Migración idempotente.
-- ============================================================

-- ------------------------------------------------------------
-- Tablas
-- ------------------------------------------------------------
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete set null,
  depth smallint not null check (depth between 1 and 3),
  author_name text not null,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  status text not null default 'visible' check (status in ('visible', 'hidden', 'deleted')),
  edited_at timestamptz,
  hidden_at timestamptz,
  hidden_by uuid references auth.users(id),
  deleted_at timestamptz,
  deleted_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.comment_reports (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.comments(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('spam', 'abuse', 'offtopic', 'other')),
  details text check (char_length(details) <= 500),
  status text not null default 'open' check (status in ('open', 'resolved')),
  resolved_by uuid references auth.users(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (comment_id, reporter_id)
);

create index if not exists comments_post_tree_idx
  on public.comments (post_id, parent_id, created_at);

create index if not exists comment_reports_status_idx
  on public.comment_reports (status, created_at desc);

-- ------------------------------------------------------------
-- Helper de proveedor Google
-- ------------------------------------------------------------
create or replace function public.is_google_auth()
returns boolean
language sql
stable
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'provider', '') = 'google';
$$;

grant execute on function public.is_google_auth() to anon, authenticated;

-- ------------------------------------------------------------
-- Normalización del árbol (máximo 3 niveles)
-- ------------------------------------------------------------
create or replace function public.comments_normalize_tree()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  parent_row public.comments%rowtype;
begin
  if TG_OP = 'UPDATE' then
    if NEW.id is distinct from OLD.id
       or NEW.post_id is distinct from OLD.post_id
       or NEW.author_id is distinct from OLD.author_id
       or NEW.parent_id is distinct from OLD.parent_id
       or NEW.created_at is distinct from OLD.created_at
       or NEW.depth is distinct from OLD.depth
       or NEW.author_name is distinct from OLD.author_name then
      raise exception 'No puedes cambiar la identidad, el autor, el articulo o el padre del comentario';
    end if;
  end if;

  if TG_OP = 'INSERT' and not public.is_admin() then
    NEW.author_name := coalesce(
      nullif(auth.jwt() -> 'user_metadata' ->> 'name', ''),
      nullif(auth.jwt() ->> 'email', ''),
      'Lector'
    );
    NEW.created_at := now();
    NEW.status := 'visible';
    NEW.hidden_at := null;
    NEW.hidden_by := null;
    NEW.deleted_at := null;
    NEW.deleted_by := null;
    NEW.edited_at := null;
  end if;

  NEW.body := btrim(NEW.body);
  if char_length(NEW.body) = 0 then
    raise exception 'El comentario no puede estar vacio';
  end if;

  if NEW.parent_id is null then
    NEW.depth := 1;
  else
    select * into parent_row from public.comments where id = NEW.parent_id;
    if not found then
      raise exception 'Comentario padre no encontrado';
    end if;
    if parent_row.post_id is distinct from NEW.post_id then
      raise exception 'El comentario padre pertenece a otro articulo';
    end if;
    if parent_row.depth >= 3 then
      NEW.parent_id := parent_row.parent_id;
      NEW.depth := 3;
    else
      NEW.depth := parent_row.depth + 1;
    end if;
  end if;

  if TG_OP = 'UPDATE' then
    if NEW.body is distinct from OLD.body then
      NEW.edited_at := now();
    else
      NEW.edited_at := OLD.edited_at;
    end if;
  end if;
  NEW.updated_at := now();
  return NEW;
end;
$$;

drop trigger if exists comments_normalize_tree on public.comments;
create trigger comments_normalize_tree
  before insert or update on public.comments
  for each row execute function public.comments_normalize_tree();

-- ------------------------------------------------------------
-- Contador público: solo comentarios visibles
-- ------------------------------------------------------------
create or replace function public.comments_sync_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target uuid;
begin
  if TG_OP = 'DELETE' then
    target := OLD.post_id;
  else
    target := NEW.post_id;
  end if;

  update public.posts p
     set comments_count = (
       select count(*) from public.comments c
       where c.post_id = target and c.status = 'visible'
     )
   where p.id = target;
  return null;
end;
$$;

drop trigger if exists comments_sync_count on public.comments;
create trigger comments_sync_count
  after insert or update or delete on public.comments
  for each row execute function public.comments_sync_count();

-- ------------------------------------------------------------
-- Ventana de edición de 15 minutos y campos de moderación
-- ------------------------------------------------------------
create or replace function public.comments_guard_edit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() and TG_OP = 'UPDATE' and NEW.body is distinct from OLD.body then
    raise exception 'Un administrador no puede cambiar el texto de un comentario';
  end if;

  if not public.is_admin() and TG_OP = 'UPDATE' then
    if NEW.body is distinct from OLD.body
       and now() > OLD.created_at + interval '15 minutes' then
      raise exception 'Edit window expired';
    end if;
    if NEW.status is distinct from OLD.status
       or NEW.hidden_at is distinct from OLD.hidden_at
       or NEW.hidden_by is distinct from OLD.hidden_by
       or NEW.deleted_at is distinct from OLD.deleted_at
       or NEW.deleted_by is distinct from OLD.deleted_by then
      raise exception 'Solo un administrador puede moderar comentarios';
    end if;
  end if;

  return NEW;
end;
$$;

drop trigger if exists comments_guard_edit on public.comments;
create trigger comments_guard_edit
  before update on public.comments
  for each row execute function public.comments_guard_edit();

-- ------------------------------------------------------------
-- RLS de comentarios
-- ------------------------------------------------------------
alter table public.comments enable row level security;

-- La tabla base solo la leen su autor y el admin; el hilo público usa la vista enmascarada.
drop policy if exists "Comentarios: lectura publica" on public.comments;
drop policy if exists "Comentarios: lectura propia o admin" on public.comments;
create policy "Comentarios: lectura propia o admin" on public.comments
  for select to authenticated using (author_id = auth.uid() or public.is_admin());

drop policy if exists "Comentarios: escritura Google" on public.comments;
create policy "Comentarios: escritura Google" on public.comments
  for insert to authenticated with check (
    public.is_google_auth()
    and author_id = auth.uid()
    and exists (
      select 1 from public.posts p
      where p.id = post_id
        and p.status in ('published', 'scheduled')
        and p.published_at <= now()
        and exists (
          select 1 from public.post_translations t
          where t.post_id = p.id and t.is_published
        )
    )
  );

drop policy if exists "Autor: edita su comentario" on public.comments;
-- La ventana de 15 min la aplica comments_guard_edit; si estuviera en USING,
-- PostgREST no encontraría la fila y devolvería éxito sin escribir nada.
create policy "Autor: edita su comentario" on public.comments
  for update to authenticated
  using (author_id = auth.uid() and status = 'visible')
  with check (author_id = auth.uid() and status = 'visible');

drop policy if exists "Admin: modera comentarios" on public.comments;
create policy "Admin: modera comentarios" on public.comments
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- El borrado físico está prohibido: el borrado es siempre suave.
drop policy if exists "Comentarios: borrado" on public.comments;

-- ------------------------------------------------------------
-- RLS de reportes
-- ------------------------------------------------------------
alter table public.comment_reports enable row level security;

drop policy if exists "Reportes: lectura" on public.comment_reports;
create policy "Reportes: lectura" on public.comment_reports
  for select to authenticated using (public.is_admin() or reporter_id = auth.uid());

drop policy if exists "Reportes: creacion Google" on public.comment_reports;
create policy "Reportes: creacion Google" on public.comment_reports
  for insert to authenticated with check (
    public.is_google_auth()
    and reporter_id = auth.uid()
    and not exists (
      select 1 from public.comments c
      where c.id = comment_id and c.author_id = auth.uid()
    )
  );

drop policy if exists "Admin: resuelve reportes" on public.comment_reports;
create policy "Admin: resuelve reportes" on public.comment_reports
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ------------------------------------------------------------
-- Vista pública: mantiene los marcadores sin exponer el cuerpo moderado
-- ------------------------------------------------------------
create or replace view public.comments_public as
select
  c.id,
  c.post_id,
  c.author_id,
  c.parent_id,
  c.depth,
  c.author_name,
  case when c.status = 'visible' then c.body else '' end as body,
  c.status,
  c.edited_at,
  c.created_at
from public.comments c
where exists (
  select 1 from public.posts p
  where p.id = c.post_id
    and p.status in ('published', 'scheduled')
    and p.published_at <= now()
    and exists (
      select 1 from public.post_translations t
      where t.post_id = p.id and t.is_published
    )
);

-- ------------------------------------------------------------
-- Permisos
-- ------------------------------------------------------------
revoke select on public.comments from anon;
grant select on public.comments to authenticated;
grant select on public.comments_public to anon, authenticated;
grant insert, update on public.comments to authenticated;
grant select, insert, update on public.comment_reports to authenticated;
revoke delete on public.comments, public.comment_reports from anon, authenticated;
