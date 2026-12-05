-- ============================================================
-- Aliento — Analítica: permisos de escritura para service_role
-- La tabla page_views quedó sin grants para service_role, por lo que
-- /api/analytics/track fallaba con:
--   permission denied for table page_views (SQLSTATE 42501)
-- La escritura la hace el cliente admin (rol service_role).
-- Migración idempotente.
-- ============================================================

grant usage on schema public to service_role;

grant select, insert, update on public.page_views to service_role;
