-- ============================================================
-- Aliento — Fase 3, corte B: reacciones 👍 en comentarios
-- Migración idempotente. Se aplica DESPUÉS de 20261128000005.
-- Una reacción por usuario y comentario: toggle insert/delete.
-- ============================================================

create table if not exists public.comment_reactions (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (comment_id, user_id)
);

create index if not exists comment_reactions_comment_idx
  on public.comment_reactions (comment_id);

alter table public.comment_reactions enable row level security;

-- ------------------------------------------------------------
-- RLS: solo Google autenticado, en comentarios visibles de posts publicados
-- ------------------------------------------------------------
drop policy if exists "Reacciones: lectura propia" on public.comment_reactions;
create policy "Reacciones: lectura propia" on public.comment_reactions
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "Reacciones: creacion Google" on public.comment_reactions;
create policy "Reacciones: creacion Google" on public.comment_reactions
  for insert to authenticated with check (
    public.is_google_auth()
    and user_id = auth.uid()
    and exists (
      select 1 from public.comments c
      where c.id = comment_id
        and c.status = 'visible'
        and exists (
          select 1 from public.posts p
          where p.id = c.post_id
            and p.status in ('published', 'scheduled')
            and p.published_at <= now()
            and exists (
              select 1 from public.post_translations t
              where t.post_id = p.id and t.is_published
            )
        )
    )
  );

drop policy if exists "Reacciones: borrado propio" on public.comment_reactions;
create policy "Reacciones: borrado propio" on public.comment_reactions
  for delete to authenticated using (user_id = auth.uid());

-- ------------------------------------------------------------
-- Conteo agregado en lectura: sin trigger ni columna denormalizada
-- ------------------------------------------------------------
create or replace view public.comment_reaction_counts as
select
  r.comment_id as comment_id,
  c.post_id as post_id,
  count(*)::int as count
from public.comment_reactions r
join public.comments c on c.id = r.comment_id
where c.status = 'visible'
  and exists (
    select 1 from public.posts p
    where p.id = c.post_id
      and p.status in ('published', 'scheduled')
      and p.published_at <= now()
      and exists (
        select 1 from public.post_translations t
        where t.post_id = p.id and t.is_published
      )
  )
group by r.comment_id, c.post_id;

-- ------------------------------------------------------------
-- Permisos
-- ------------------------------------------------------------
grant select on public.comment_reaction_counts to anon, authenticated;
grant select, insert, delete on public.comment_reactions to authenticated;
revoke update on public.comment_reactions from anon, authenticated;
