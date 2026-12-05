-- ============================================================
-- Aliento — Analítica: sesiones anónimas y tracking de todas las páginas
-- Migración idempotente. Sin cookies, sin IP cruda ni user-agent.
-- El `session_id` vive en sessionStorage y se borra al cerrar la pestaña.
-- ============================================================

alter table public.page_views
  add column if not exists session_id uuid,
  add column if not exists page_type text not null default 'article';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'page_views_page_type_check'
      and conrelid = 'public.page_views'::regclass
  ) then
    alter table public.page_views
      add constraint page_views_page_type_check
      check (page_type in ('home', 'article', 'other'));
  end if;
end $$;

-- Las páginas que no son artículos no tienen slug de artículo.
alter table public.page_views
  alter column post_slug drop not null;

create index if not exists page_views_session_id_idx
  on public.page_views (session_id);

create index if not exists page_views_page_type_idx
  on public.page_views (page_type);

-- ------------------------------------------------------------
-- RPCs de artículos: se filtran por page_type para conservar las
-- métricas históricas de artículos.
-- ------------------------------------------------------------
create or replace function public.analytics_totals()
returns table (
  total_views bigint,
  total_seconds bigint,
  avg_seconds numeric,
  unique_posts bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    count(*)::bigint as total_views,
    coalesce(sum(duration_seconds), 0)::bigint as total_seconds,
    coalesce(avg(duration_seconds), 0)::numeric as avg_seconds,
    count(distinct post_slug)::bigint as unique_posts
  from public.page_views
  where page_type = 'article';
$$;

-- Cambia el tipo de retorno (agrega unique_sessions), por eso se recrea.
drop function if exists public.analytics_top_posts(int);

create or replace function public.analytics_top_posts(limit_count int default 10)
returns table (
  post_slug text,
  locale text,
  views bigint,
  total_seconds bigint,
  avg_seconds numeric,
  unique_sessions bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    pv.post_slug,
    pv.locale,
    count(*)::bigint as views,
    coalesce(sum(pv.duration_seconds), 0)::bigint as total_seconds,
    coalesce(avg(pv.duration_seconds), 0)::numeric as avg_seconds,
    count(distinct pv.session_id)::bigint as unique_sessions
  from public.page_views pv
  where pv.page_type = 'article'
  group by pv.post_slug, pv.locale
  order by views desc, total_seconds desc
  limit least(greatest(coalesce(limit_count, 10), 1), 100);
$$;

create or replace function public.analytics_by_day(days int default 30)
returns table (
  day date,
  views bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  with params as (
    select
      (now() at time zone 'UTC')::date as today,
      least(greatest(coalesce(days, 30), 1), 365) as n
  ),
  bounds as (
    select generate_series(
      (p.today - (p.n - 1)),
      p.today,
      interval '1 day'
    )::date as day
    from params p
  ),
  counts as (
    select
      (pv.started_at at time zone 'UTC')::date as day,
      count(*)::bigint as views
    from public.page_views pv, params p
    where pv.started_at >= ((p.today - (p.n - 1))::timestamp at time zone 'UTC')
      and pv.page_type = 'article'
    group by 1
  )
  select
    b.day,
    coalesce(c.views, 0)::bigint as views
  from bounds b
  left join counts c on c.day = b.day
  order by b.day asc;
$$;

create or replace function public.analytics_by_hour()
returns table (
  hour int,
  views bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  with hours as (
    select generate_series(0, 23) as hour
  ),
  counts as (
    select
      extract(hour from (pv.started_at at time zone 'UTC'))::int as hour,
      count(*)::bigint as views
    from public.page_views pv
    where pv.page_type = 'article'
    group by 1
  )
  select
    h.hour::int as hour,
    coalesce(c.views, 0)::bigint as views
  from hours h
  left join counts c on c.hour = h.hour
  order by h.hour asc;
$$;

create or replace function public.analytics_by_location(limit_count int default 10)
returns table (
  country text,
  city text,
  views bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    pv.country,
    pv.city,
    count(*)::bigint as views
  from public.page_views pv
  where pv.page_type = 'article'
  group by pv.country, pv.city
  order by views desc
  limit least(greatest(coalesce(limit_count, 10), 1), 100);
$$;

-- ------------------------------------------------------------
-- Totales por sesión: sesiones únicas, sesiones que solo vieron la home,
-- sesiones con más de una página y promedio de páginas por sesión.
-- ------------------------------------------------------------
create or replace function public.analytics_sessions_totals()
returns table (
  total_sessions bigint,
  home_only_sessions bigint,
  multi_page_sessions bigint,
  avg_pages numeric
)
language sql
stable
security invoker
set search_path = public
as $$
  with session_stats as (
    select
      session_id,
      count(*)::bigint as pages,
      bool_and(page_type = 'home') as home_only
    from public.page_views
    where session_id is not null
    group by session_id
  )
  select
    count(*)::bigint as total_sessions,
    count(*) filter (where home_only)::bigint as home_only_sessions,
    count(*) filter (where pages > 1)::bigint as multi_page_sessions,
    coalesce(round(avg(pages), 2), 0)::numeric as avg_pages
  from session_stats;
$$;

-- ------------------------------------------------------------
-- Permisos
-- ------------------------------------------------------------
revoke all on function public.analytics_top_posts(int) from public;
revoke all on function public.analytics_top_posts(int) from anon;
grant execute on function public.analytics_top_posts(int) to authenticated;
grant execute on function public.analytics_top_posts(int) to service_role;

revoke all on function public.analytics_sessions_totals() from public;
revoke all on function public.analytics_sessions_totals() from anon;
grant execute on function public.analytics_sessions_totals() to authenticated;
grant execute on function public.analytics_sessions_totals() to service_role;
