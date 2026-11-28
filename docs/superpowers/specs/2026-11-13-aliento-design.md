# Especificación de diseño — Blog "Aliento"

- Fecha original: 2026-11-13
- Estado: aprobada
- Restaurada: 2026-11-28 (el repo se reinicializó durante la Fase 0 y se perdió el archivo original)

## Objetivo

Blog personal adventista con reflexiones, testimonios, análisis, aprendizajes, consejos de salud y vídeos. El autor publica sin tocar código; los lectores entran con Google para comentar, dar like y compartir. La app se instala como PWA y degrada elegantemente si Supabase falla o se pausa.

## Decisiones de arquitectura

- **Frontend:** Next.js App Router + TypeScript + Tailwind + shadcn/ui.
- **Backend:** Supabase (Auth, Postgres, Storage).
- **Editor:** BlockNote. Guardar `content_json` y `content_html` sanitizado en `post_translations`.
- **Idiomas:** español por defecto, inglés opcional por artículo, con `is_published` por traducción. Rutas con prefijo `/es` y `/en`.
- **Comentarios:** solo usuarios registrados con Google, anidados hasta 3 niveles, moderación por reportes (sin aprobación previa en v1).
- **Vídeos:** solo incrustaciones de YouTube/Vimeo validadas.
- **Imágenes:** validación en cliente, HEIC→JPEG si hace falta, conversión a WebP, límite 20 MB de entrada y ≤1,2 MB de salida, variantes 400/800/1600/OG, re-codificación con `sharp`.
- **PWA:** manifest + Serwist/Workbox; NetworkFirst para HTML, CacheFirst para imágenes, NetworkOnly para `/admin` y sesión.
- **Notificaciones:** Web Push con VAPID (`new_posts`, `comment_replies`); correos al autor vía Resend.
- **Errores:** páginas 404/500/offline, `/api/health`, Sentry, UptimeRobot, reintentos y modo solo lectura si Supabase cae.
- **Continuidad:** latido diario para evitar la pausa del plan Free, copias propias semanales cifradas a Cloudflare R2, runbook y tablas `backup_runs`, `ops_events`, `ops_heartbeats`. Los backups de DB de Supabase no incluyen Storage, por eso Storage se sincroniza aparte.
- **Coste:** plan gratuito mientras sea posible; Pro solo si el proyecto crece.

## Diseño visual

Editorial cálido: serif Fraunces para titulares, Source Serif 4 para cuerpo, Inter para interfaz. Paleta crema `#FAF7F2`, oliva `#5C6B4F`, terracota `#C06B43`, dorado `#C9A227`, tinta `#1E2420`. Modo oscuro con el mismo contraste.

## Fases

0. Fundaciones (repo, Next.js, Tailwind, Supabase, Google Auth, monitorización, latido).
1. Sitio público (i18n, modelo de datos, portada, artículo, SEO, sitemap/RSS).
2. CMS y medios (BlockNote, pipeline de imágenes, publicación, programación).
3. Social (comentarios, likes, compartir, recomendaciones).
4. Crecimiento (newsletter, testimonios, versículo del día).
5. Notificaciones y PWA avanzada (manifest, service worker, push, preferencias).

Cada fase deja algo funcional por sí mismo.
