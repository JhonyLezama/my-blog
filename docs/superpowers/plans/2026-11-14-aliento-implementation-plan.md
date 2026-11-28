# Plan de implementación — Blog "Aliento"

- Fecha original: 2026-11-14
- Estado: en ejecución
- Restaurado: 2026-11-28 (versión consolidada; el original se perdió al reinicializar el repo)

## Fase 0 — Fundaciones ✅

Repo, Next.js 15 + React 19 + Tailwind v4, paleta editorial, fuentes, Supabase Auth con Google (PKCE), cliente browser/server/middleware, `/admin` protegido, `/api/health`, heartbeat diario. Commit `2332959`.

## Fase 1 — Sitio público (en curso)

| Tarea | Criterio de aceptación |
|---|---|
| 1.1 next-intl con `es`/`en` | Rutas siempre con prefijo; `/` redirige; selector de idioma |
| 1.2 Mensajes ES/EN | `messages/es.json` y `messages/en.json` |
| 1.3 Modelo de datos | `categories`, `posts`, `post_translations`, `media`, `verses` + RLS + grants |
| 1.4 Portada | Listado de artículos publicados, categorías, estado de sesión |
| 1.5 Artículo | `/{locale}/blog/{slug}`, tiempo de lectura, metadata, JSON-LD |
| 1.6 SEO/OG | canonical, hreflang, Open Graph, JSON-LD BlogPosting |
| 1.7 Sitemap y RSS | `/sitemap.xml` y `/{locale}/rss.xml` |

**Criterio de aceptación Fase 1:** rutas es/en funcionando, sitemap y RSS válidos, portada y artículo con artículos publicados, Lighthouse móvil ≥ 95 (pendiente de medir con contenido real).

## Fase 2 — CMS y medios

BlockNote, bloques personalizados (versículo, aviso de salud, vídeo), pipeline de imágenes con WebP y variantes, biblioteca de medios, estados de publicación, programación, sanitización de HTML.

**Criterio:** artículo creado desde el panel, imagen de 12 MB → ≤1,2 MB en <10 s, borrador no público.

## Fase 3 — Social

Comentarios Google-only hasta 3 niveles, edición 15 min, reportes y moderación, likes con trigger de contador, compartir nativo + botones, recomendaciones por etiquetas/categoría/recencia.

**Criterio:** dos usuarios comentan y responden, like persiste y se deshace, compartir copia enlace correcto.

## Fase 4 — Crecimiento

Newsletter con doble opt-in y baja, testimonios con aprobación, versículo del día cargado por mes.

**Criterio:** confirmación y baja funcionan, testimonio no se publica sin aprobación, SPF/DKIM configurados.

## Fase 5 — Notificaciones y PWA avanzada

Manifest, iconos, Serwist, estrategias de caché, instalación y actualización, Web Push VAPID con cola y reintentos, preferencias de lector, alternativa newsletter en iOS.

**Criterio:** aviso recibido al publicar, app instalable, offline muestra artículos visitados.

## Dependencias

`Fase 0 → 1 → 2 → 3 → 4 → 5`. Cada fase deja algo funcional.

## Riesgos mitigados

Pausa de Supabase (latido + copia R2), pérdida de contenido (autoguardado + export), coste (límites de imagen y spend caps), errores (Sentry + health + modo solo lectura), traducciones incompletas (inglés opcional).
