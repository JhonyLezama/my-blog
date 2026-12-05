-- ============================================================
-- Aliento — Analítica propia: tabla page_views + RPCs de agregación
-- Migración idempotente. Sin IP, sin cookie de tracking, sin user-agent.
-- Escrituras vía service-role (bypassa RLS); lecturas admin por RLS (RPCs security invoker).
-- ============================================================

create table if not exists public.page_views (
  id uuid primary key,
  post_id uuid references public.posts(id) on delete set null,
  post_slug text not null,
  locale text not null,
  path text not null,
  started_at timestamptz not null default now(),
  duration_seconds integer not null default 0 check (duration_seconds >= 0 and duration_seconds <= 14400),
  country text,
  region text,
  city text,
  lat double precision,
  lng double precision,
  location_source text not null default 'ip'
);

create index if not exists page_views_started_at_idx
  on public.page_views (started_at desc);

create index if not exists page_views_post_slug_idx
  on public.page_views (post_slug);

create index if not exists page_views_country_city_idx
  on public.page_views (country, city);

alter table public.page_views enable row level security;

-- ------------------------------------------------------------
-- RLS: solo lectura admin. Escrituras vía service-role (bypassa RLS).
-- ------------------------------------------------------------
drop policy if exists "Analytics: admin read" on public.page_views;
create policy "Analytics: admin read" on public.page_views
  for select to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'admin'
    )
  );

revoke all on public.page_views from anon;
grant select on public.page_views to authenticated;

-- ------------------------------------------------------------
-- RPCs de agregación (security invoker: RLS de page_views aplica = solo admin lee)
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
  from public.page_views;
$$;

create or replace function public.analytics_top_posts(limit_count int default 10)
returns table (
  post_slug text,
  locale text,
  views bigint,
  total_seconds bigint,
  avg_seconds numeric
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
    coalesce(avg(pv.duration_seconds), 0)::numeric as avg_seconds
  from public.page_views pv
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
  group by pv.country, pv.city
  order by views desc
  limit least(greatest(coalesce(limit_count, 10), 1), 100);
$$;

-- ------------------------------------------------------------
-- Permisos
-- ------------------------------------------------------------
revoke all on function public.analytics_totals() from public;
revoke all on function public.analytics_totals() from anon;
revoke all on function public.analytics_top_posts(int) from public;
revoke all on function public.analytics_top_posts(int) from anon;
revoke all on function public.analytics_by_day(int) from public;
revoke all on function public.analytics_by_day(int) from anon;
revoke all on function public.analytics_by_hour() from public;
revoke all on function public.analytics_by_hour() from anon;
revoke all on function public.analytics_by_location(int) from public;
revoke all on function public.analytics_by_location(int) from anon;

grant execute on function public.analytics_totals() to authenticated;
grant execute on function public.analytics_top_posts(int) to authenticated;
grant execute on function public.analytics_by_day(int) to authenticated;
grant execute on function public.analytics_by_hour() to authenticated;
grant execute on function public.analytics_by_location(int) to authenticated;

grant execute on function public.analytics_totals() to service_role;
grant execute on function public.analytics_top_posts(int) to service_role;
grant execute on function public.analytics_by_day(int) to service_role;
grant execute on function public.analytics_by_hour() to service_role;
grant execute on function public.analytics_by_location(int) to service_role;