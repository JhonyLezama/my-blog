-- ============================================================
-- Aliento — Reacciones al artículo completo
-- Migración idempotente. Se aplica DESPUÉS de 20261205000002.
-- Dos reacciones independientes por usuario y artículo: amén / me ayudó.
-- ============================================================

create table if not exists public.post_reactions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('amen', 'helped')),
  created_at timestamptz not null default now(),
  unique (post_id, user_id, kind)
);

create index if not exists post_reactions_post_idx
  on public.post_reactions (post_id);

alter table public.post_reactions enable row level security;

-- ------------------------------------------------------------
-- RLS: solo Google autenticado, en posts públicamente visibles
-- ------------------------------------------------------------
drop policy if exists "Reacciones de artículo: lectura propia" on public.post_reactions;
create policy "Reacciones de artículo: lectura propia" on public.post_reactions
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "Reacciones de artículo: creacion Google" on public.post_reactions;
create policy "Reacciones de artículo: creacion Google" on public.post_reactions
  for insert to authenticated with check (
    public.is_google_auth()
    and user_id = auth.uid()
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

drop policy if exists "Reacciones de artículo: borrado propio" on public.post_reactions;
create policy "Reacciones de artículo: borrado propio" on public.post_reactions
  for delete to authenticated using (user_id = auth.uid());

-- ------------------------------------------------------------
-- Conteo agregado en lectura: sin trigger ni columna denormalizada
-- ------------------------------------------------------------
create or replace view public.post_reaction_counts as
select
  r.post_id as post_id,
  r.kind as kind,
  count(*)::int as count
from public.post_reactions r
join public.posts p on p.id = r.post_id
where p.status in ('published', 'scheduled')
  and p.published_at <= now()
  and exists (
    select 1 from public.post_translations t
    where t.post_id = p.id and t.is_published
  )
group by r.post_id, r.kind;

-- ------------------------------------------------------------
-- Permisos
-- ------------------------------------------------------------
grant select on public.post_reaction_counts to anon, authenticated;
grant select, insert, delete on public.post_reactions to authenticated;
revoke update on public.post_reactions from anon, authenticated;
