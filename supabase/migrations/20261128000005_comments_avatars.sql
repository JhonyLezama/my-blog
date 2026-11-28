-- ============================================================
-- Aliento — Fase 3-A, extensión: avatar del autor en comentarios
-- Migración idempotente. Se aplica DESPUÉS de 20261128000004.
-- ============================================================

alter table public.comments
  add column if not exists author_avatar_url text;

alter table public.comments
  drop constraint if exists comments_author_avatar_url_length;
alter table public.comments
  add constraint comments_author_avatar_url_length
  check (author_avatar_url is null or char_length(author_avatar_url) <= 2048);

-- ------------------------------------------------------------
-- Copiar la foto del JWT al crear y prohibir cambiarla después
-- ------------------------------------------------------------
create or replace function public.comments_normalize_tree()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  parent_row public.comments%rowtype;
  avatar_from_jwt text;
begin
  if TG_OP = 'UPDATE' then
    if NEW.id is distinct from OLD.id
       or NEW.post_id is distinct from OLD.post_id
       or NEW.author_id is distinct from OLD.author_id
       or NEW.parent_id is distinct from OLD.parent_id
       or NEW.created_at is distinct from OLD.created_at
       or NEW.depth is distinct from OLD.depth
       or NEW.author_name is distinct from OLD.author_name
       or NEW.author_avatar_url is distinct from OLD.author_avatar_url then
      raise exception 'No puedes cambiar la identidad, el autor, el articulo, el padre o el avatar del comentario';
    end if;
  end if;

  if TG_OP = 'INSERT' and not public.is_admin() then
    NEW.author_name := coalesce(
      nullif(auth.jwt() -> 'user_metadata' ->> 'name', ''),
      nullif(auth.jwt() ->> 'email', ''),
      'Lector'
    );
    avatar_from_jwt := nullif(btrim(coalesce(
      auth.jwt() -> 'user_metadata' ->> 'avatar_url',
      auth.jwt() -> 'user_metadata' ->> 'picture'
    )), '');
    NEW.author_avatar_url := case
      when avatar_from_jwt like 'https://%' then avatar_from_jwt
      else null
    end;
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

-- La columna nueva se añade AL FINAL: CREATE OR REPLACE VIEW solo permite
-- ampliar la vista por la derecha.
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
  c.created_at,
  c.author_avatar_url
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

grant select on public.comments_public to anon, authenticated;
