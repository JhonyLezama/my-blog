# Especificación de diseño — Aliento Fase 2: CMS y medios

- Fecha: 2026-11-27
- Estado: aprobada en brainstorming (tres secciones aprobadas por el usuario)
- Relación: extiende `docs/superpowers/specs/2026-11-13-aliento-design.md` y su plan de implementación.

## Objetivo

Permitir al autor crear, editar y publicar artículos desde el panel sin tocar código, con imágenes optimizadas y control de estados, manteniendo el sitio público rápido y bilingüe.

### Criterios de aceptación

1. Un artículo se crea íntegramente desde `/{locale}/admin/articles`.
2. Una imagen de entrada de 12 MB se convierte a WebP de ≤1,2 MB en menos de 10 s en local, con variantes 400/800/1600/OG.
3. Un borrador no es visible en portada, artículo, RSS ni sitemap.
4. Un artículo programado no aparece en público antes de `scheduled_for` y aparece después sin intervención manual.
5. La traducción inglesa es independiente: publicar en español no publica automáticamente el inglés.
6. Un usuario sin rol `admin` no puede crear, editar ni borrar artículos ni imágenes.
7. Los bloques de vídeo solo aceptan YouTube/Vimeo y el HTML guardado no contiene scripts ni atributos `on*`.

### No objetivos de esta fase

Comentarios, likes, compartir, newsletter, notificaciones push, PWA avanzada, Sentry, backups R2, HEIC y biblioteca de medios independiente (será un selector dentro del editor).

## Decisiones aprobadas

| Decisión | Elección | Alternativa descartada |
|---|---|---|
| Permisos de escritura | Solo `profiles.role = 'admin'` | Cualquier usuario autenticado |
| Storage | Bucket `media` público; solo el `path` en BD | Bucket privado con URLs firmadas |
| Programación | Filtro `published_at <= ahora` al leer | Cron de GitHub Actions |
| Bloques especiales | Bloques BlockNote reales con render propio | Marcadores en texto plano |
| Subida de imágenes | Compresión en cliente + `sharp` en servidor | Enviar el original al servidor |
| Enfoque de entrega | Corte vertical único (A) | Medios primero / editor aislado |

## Arquitectura

### Rutas nuevas

| Ruta | Función |
|---|---|
| `/{locale}/admin/articles` | Listado con estado: borrador, programado, publicado, archivado |
| `/{locale}/admin/articles/new` | Editor de creación |
| `/{locale}/admin/articles/[id]` | Editor de edición con pestañas ES/EN |
| `/api/media/upload` | Route Handler único: recibe imagen reducida, genera variantes, sube a Storage |

Las mutaciones de datos se implementan como **Server Actions** en `src/app/[locale]/admin/articles/actions.ts`: `saveDraft`, `publish`, `schedule`, `archive`. No se crea una API REST propia para artículos.

### Módulos

| Módulo | Responsabilidad |
|---|---|
| `lib/admin-posts.ts` | Validación zod y escrituras de `posts` + `post_translations`. Solo servidor. |
| `lib/posts.ts` | Tipos compartidos y helper único de consulta pública con filtro de fecha. |
| `lib/media.ts` | Paths, nombres de variantes y resolver de URL pública. |
| `lib/image-pipeline.ts` | Re-codificación y variantes con `sharp`. Solo servidor. |
| `lib/editor/` | Esquemas de bloques custom, conversión `blocks → HTML` y saneamiento. Testeable sin Supabase. |
| `lib/slug.ts` | Slugify y comprobación de unicidad por idioma. |

### Renderizado

Se mantiene `content_html` en `post_translations` y el render de Fase 1. Los bloques custom se transforman en HTML semántico con clases propias (`.prose-verse`, `.prose-health`, `.prose-video`) definidas en `globals.css`, sin depender del purgado de Tailwind ni de JavaScript en la página pública.

### Dependencias nuevas

`@blocknote/core`, `@blocknote/react`, `@blocknote/mantine`, `sharp`, `sanitize-html`, `zod` y `browser-image-compression` para el redimensionado en cliente.

## Modelo de datos y permisos

La migración debe ser idempotente (`create ... if not exists`, `drop policy if exists`).

1. `public.is_admin()`: función `security definer`, `stable`, con `search_path = public`, que comprueba `auth.uid()` contra `profiles.role = 'admin'`. Evita recursión RLS.
2. `posts`, `post_translations`, `media`: se conservan las policies de lectura pública actuales; se reemplazan las de escritura para exigir `is_admin()`. Los borradores siguen sin ser legibles por anon.
3. Bucket `media` público, creado por SQL, con policies en `storage.objects`: `select` para todos; `insert`, `update` y `delete` solo para `is_admin()`.
4. Trigger de `updated_at` en `posts` y `post_translations`.
5. Columna `reading_minutes` en `post_translations`, calculada a partir del HTML de esa traducción. La columna de `posts` se mantiene como fallback de Fase 1.

## Flujo de publicación

| Acción | Efecto |
|---|---|
| `saveDraft` | Upsert de `posts` + traducción activa. Slug generado desde el título si falta, único por idioma. Autoguardado con debounce. |
| `publish` | Requiere título, slug y contenido. `status='published'`, `published_at=now()`, `is_published=true`. |
| `schedule` | `status='scheduled'`, `published_at=scheduled_for` (futuro), `is_published=true`. |
| `archive` | `status='archived'`; deja de ser público. |

El helper público de `lib/posts.ts` filtra `status IN ('published','scheduled')` **y** `published_at <= ahora`. Portada, artículo, sitemap y RSS lo consumen. El editor tiene pestañas ES y EN; `is_published` es independiente por traducción.

## Pipeline de imágenes

1. **Cliente:** valida tipo (JPEG, PNG, WebP, AVIF), tamaño ≤20 MB y reduce a ≤1600 px antes del envío.
2. **Servidor:** `sharp` genera el original WebP y las variantes 400, 800, 1600 y OG (1200×630). Cada salida debe ser ≤1,2 MB; si se excede, se re-comprime bajando calidad hasta cumplir.
3. **Paths:** la ruta base es `media/{anio}/{mes}/{uuid}` y cada objeto se nombra `{uuid}-{variante}.webp`, con `variante ∈ {original, 400, 800, 1600, og}`. `media.path` guarda la ruta base y `media.variants` un mapa `{ "400": "uuid-400.webp", ... }`.
4. **URL pública:** `${NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${media.path con la variante elegida}`.
5. **Errores:** 415 para formato no soportado, 413 para tamaño excedido, 502 para fallo de Storage. Ningún error de imagen pierde el texto en edición.

## Saneamiento y bloques

`sanitize.ts` aplica allowlist al guardar y una segunda pasada al renderizar: etiquetas de texto, `h2`–`h4`, listas, citas, `code` y enlaces `http/https` con `rel=noopener`. Imágenes solo del dominio del bucket. Los vídeos se generan únicamente desde el bloque custom, con hosts permitidos `youtube.com`, `youtu.be`, `youtube-nocookie.com` y `vimeo.com`; se usa `youtube-nocookie.com` para incrustaciones de YouTube y `loading="lazy"`. Cualquier otro host se rechaza en el editor con mensaje visible. Se prohíben `script`, `on*` y `javascript:`.

## Errores y resiliencia

- Indicador de autoguardado: «Guardado / Guardando… / Error» y copia local en `localStorage` para no perder el borrador si falla la red.
- Si Supabase no responde, el panel pasa a modo solo lectura con aviso.
- Los errores de subida muestran causa concreta sin afectar al texto.

## Pruebas y aceptación

**Unitarias (Vitest, RED → GREEN por tarea):** slugify y unicidad, validación zod, saneamiento con cargas XSS y hosts de vídeo permitidos/rechazados, filtro de fecha de publicación, constructor de paths y variantes, y pipeline `sharp` con imagen fixture (dimensiones y ≤1,2 MB).

**Manual:** crear artículo desde el panel, subir imagen de 12 MB, publicar, verificar portada/artículo/RSS/sitemap, confirmar 404 del borrador y que el programado no aparece antes de su fecha.

## Límites documentados

HEIC se rechaza con mensaje claro. La biblioteca de medios es un selector simple dentro del editor. No se suprimen automáticamente los objetos huérfanos de Storage al borrar un artículo. La programación no usa cron: depende de que el filtro de lectura se aplique en todas las consultas públicas.
