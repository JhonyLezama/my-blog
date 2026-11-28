# SDD ledger — plan: docs/superpowers/plans/2026-11-14-aliento-implementation-plan.md

Plan: ejecución inline de Fase 1 (Fase 0 ya completada en commit 2332959).
Spec: docs/superpowers/specs/2026-11-13-aliento-design.md

Pre-flight: el plan es una tabla de alto nivel sin bloques `Interfaces:` ni líneas `Expected:`. No hay conflictos de interfaces entre tareas que detectar; se aplican reglas propias: la spec manda sobre el plan donde difieran.

Finding: `docs/superpowers/specs/` y `docs/superpowers/plans/` no existen en el working tree ni en el historial actual (`git log --all` solo tiene 3 commits; los commits de documentación del resumen se perdieron al reinicializar el repo con create-next-app).

Ruling: ejecutar Fase 1 desde el contenido del plan conservado en el contexto de la conversación, y restaurar ambos documentos al repo antes de terminar. Coste si me equivoco: el plan restaurado puede diferir en el wording del original; las tareas y criterios son los mismos.

Ruling: ejecutar en `main` sin worktree — el trabajo previo de Fase 0 ya se hizo en `main` con consentimiento del usuario y él pidió "vamos fase 1" explícitamente. Coste si me equivoco: history lineal mezclada, reversible con revert.

Ruling: el plan no trae comandos de test ni criterios ejecutables por tarea; se usa `pnpm typecheck` + `pnpm build` como verificación, y Vitest para la lógica pura (slug, reading time, i18n). Coste si me equivoco: cobertura menor que la de un plan con tests nominales.

Ruling: next-intl se configurará con prefijo siempre (`/es`, `/en`) y redirect raíz, tal como dice la spec §i18n; la Fase 0 tenía `lang="es"` fijo. Coste si me equivoco: cambio de rutas, reversible.

Task 1 (i18n): complete — tests `pnpm test -- src/lib/i18n.test.ts` 2/2 RED→GREEN; rutas `/es` 200, `/en` 200, `/` 307 verificado con `pnpm start`.

Task 2 (modelo de datos + portada + artículo + SEO): complete — tests `pnpm test` 7/7 (3 archivos) RED→GREEN; `pnpm typecheck` limpio; `pnpm build` 12/12 rutas; verificación HTTP: `/es/rss.xml` 200, `/en/rss.xml` 200, `/sitemap.xml` 200, `/es/admin` 307, `/api/health` 200.

Ruling: `post_translations` no tiene columnas `reading_minutes`/`published_at`; se leen de `posts!inner` — la spec las define en `posts`. Coste si me equivoco: consulta ajustada, reversible.

Ruling: `/sitemap.xml` se excluyó del middleware de i18l (redirigía a `/es/sitemap.xml`) — los feeds deben vivir en la raíz. Coste si me equivoco: ninguna ruta de usuario afectada.

Ruling: la migración SQL se guardó en `supabase/migrations/` pero **aún no está aplicada** en el proyecto Supabase del usuario (sin service_role key en el entorno). Las tablas devuelven 404; la portada degrada a "sin artículos" como pide la spec. Coste: Fase 1 no muestra contenido real hasta aplicarla.

Docs restaurados en versión consolidada (spec y plan), porque los originales se perdieron al reinicializar el repo. Coste: wording distinto, decisiones equivalentes.

---
