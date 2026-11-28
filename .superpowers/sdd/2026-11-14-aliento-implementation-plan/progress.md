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

## Verificación de login con Google (mismo día)

Finding: la migración Fase 1 ya estaba aplicada en Supabase al verificar — `categories`, `posts`, `post_translations` y `profiles` devuelven 200 con la anon key; 5 categorías semilla presentes; `/auth/v1/settings` confirma `google: true`. `ops_heartbeats` sí seguía ausente (404).

Finding: `/auth/v1/authorize?provider=google&redirect_to=...` devuelve 302 a `accounts.google.com` para `/auth/callback`, `/es/auth/callback` y `/en/auth/callback`. Las redirect URLs están permitidas (wildcard), así que no son el bloqueo.

Root cause de la inconsistencia de auth: Fase 1 movió `src/app/auth` a `src/app/[locale]/auth` pero tres URLs quedaron sin prefijo — `redirectTo` en signin, redirect de error en callback y `href` en auth-code-error. Funcionaban por el middleware de next-intl, pero con un salto extra y perdiendo el idioma del usuario.

Ruling: extraer `src/lib/auth-urls.ts` con helpers puros (`normalizeNext`, `buildOAuthRedirectTo`, `buildAuthErrorUrl`, `publicBaseUrl`) y testearlos con Vitest antes de tocar los componentes. Coste: un módulo nuevo, reversible.

Second root cause encontrado durante la verificación: `next start` rellena `x-forwarded-host` desde `Host`, y el callback asumía que eso implicaba HTTPS → `https://localhost:3000/...` tras un login fallido. `publicBaseUrl` deriva el protocolo de `x-forwarded-proto` y solo asume https si el host reenviado difiere del local.

Tests: `auth-urls.test.ts` RED 11 fallos → GREEN 18/18 en 4 archivos. `pnpm typecheck` limpio. `pnpm build` correcto. Verificación HTTP con `pnpm start`: `/` 307→`/es`, `/es` 200, `/en` 200, `/es/auth/signin` 200, `/en/auth/signin` 200, `/es/auth/callback?code=fake` 307→`/es/auth/auth-code-error` (http, con idioma), `/en/...` 307→`/en/auth/auth-code-error`, `/es/admin` 307→`/es/auth/signin?next=%2Fes%2Fadmin`, RSS/sitemap/health 200.

Pendiente fuera de alcance: el clic final con la cuenta de Google del usuario no se puede automatizar con las herramientas disponibles; se le entrega la URL y la comprobación en Supabase. El usuario confirmó después que el login funcionó de extremo a extremo. `ops_heartbeats` fue migrado por el usuario; verificado con la anon key: 401 `permission denied` (la tabla existe; anon no tiene grants, por diseño — el workflow usa service_role).

---
