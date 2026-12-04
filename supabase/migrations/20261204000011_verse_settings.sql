-- ============================================================
-- Aliento — Integración API.Bible y versículo automático diario
-- Ejecutar en Supabase SQL Editor. Idempotente.
-- ============================================================

alter table public.site_settings
  add column if not exists verse_auto_enabled boolean not null default true,
  add column if not exists verse_bible_id_es text not null default 'e3f420b9665abaeb-01',
  add column if not exists verse_bible_id_en text not null default '78a9f6124f344018-01',
  add column if not exists verse_timezone text not null default 'America/Lima';

alter table public.verses
  add column if not exists source text not null default 'manual',
  add column if not exists bible_id text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'verses_source_check'
  ) then
    alter table public.verses
      add constraint verses_source_check check (source in ('manual', 'auto'));
  end if;
end $$;
