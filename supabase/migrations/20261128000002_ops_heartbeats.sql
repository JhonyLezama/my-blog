-- ============================================================
-- Aliento — tabla para el latido diario del plan Free.
-- Ejecutar en Supabase SQL Editor.
-- El workflow .github/workflows/daily-heartbeat.yml inserta con service_role,
-- que bypassa RLS; no hacen falta policies de lectura pública.
-- ============================================================

create table if not exists public.ops_heartbeats (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  type text not null,
  message text,
  created_at timestamptz not null default now()
);

create index if not exists ops_heartbeats_created_at_idx
  on public.ops_heartbeats (created_at desc);

alter table public.ops_heartbeats enable row level security;
