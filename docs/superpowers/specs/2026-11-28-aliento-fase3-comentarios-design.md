# Especificación de diseño — Aliento Fase 3, corte A: comentarios y moderación

- Fecha: 2026-11-28
- Estado: aprobada en brainstorming (usuario aprobó el enfoque y las cuatro secciones del diseño)
- Relación: extiende `docs/superpowers/specs/2026-11-13-aliento-design.md` y el plan de implementación (Fase 3 — Social)
- Corte: primero de tres de la Fase 3. Quedan para después: likes/compartir (B) y recomendaciones con etiquetas (C).

## Objetivo

Permitir que dos lectores con Google comenten y se respondan en los artículos publicados, con edición durante 15 minutos y moderación manual por reportes, sin exponer el sitio a HTML arbitrario ni perder conversaciones al eliminar un comentario.

### Criterios de aceptación

1. Un usuario con sesión de Google puede publicar un comentario y responder a otro; un anónimo solo ve el hilo y un CTA de acceso.
2. El árbol llega a 3 niveles: responder a un comentario de nivel 3 crea otro comentario de nivel 3 colgado del mismo padre (nivel 2).
3. El autor puede editar el texto solo durante 15 minutos; el servidor rechaza la edición fuera de ventana aunque el cliente la envíe.
4. Cualquier usuario autenticado con Google puede reportar un comentario ajeno una sola vez, con motivo; el reporte aparece en la cola de `/admin/comments`.
5. El administrador puede ocultar, restaurar y eliminar (borrado suave) comentarios, y marcar reportes como resueltos; el contador del artículo solo incluye comentarios `visible`.
6. Al eliminar un comentario con respuestas, el texto se sustituye por «Comentario eliminado» y las respuestas siguen visibles en su misma posición.
7. El cuerpo del comentario es texto plano: nunca se renderiza como HTML.

### No objetivos de este corte

Likes, compartir, recomendaciones, etiquetas, notificaciones correo/push, aprobación previa de comentarios, auto-ocultado por número de reportes, adjuntos/imágenes en comentarios, Markdown y edición por parte del autor tras 15 minutos.

## Decisiones aprobadas

| Decisión | Elección | Alternativa descartada |
|---|---|---|
| Escrituras | Server Actions + RLS + triggers de Postgres | Route handlers con service role; cliente Supabase directo |
| Moderación | Reportes en cola; admin oculta/restaura/elimina manualmente | Auto-ocultar tras 3 reportes; reporte solo informativo |
| Borrado | Borrado suave; respuestas intactas | Borrar subárbol; reenganchar respuestas |
| Identidad | Nombre copiado al crear el comentario (`author_name`) | Leer perfil en cada render; nombre anónimo |
| Profundidad | Respuesta a nivel 3 se aplana al nivel 3 | Desactivar responder; permitir nivel 4 |
| Hilo | Compartido por `posts.id`, visible en `/es` y `/en` | Un hilo por `post_translations.id` |
| Texto | Texto plano, escapado por React | Markdown o HTML saneado |

## Arquitectura

### Módulos y rutas nuevas

| Ruta / módulo | Responsabilidad |
|---|---|
| `supabase/migrations/20261128000004_fase3_comments.sql` | Tablas, índices, funciones y triggers. Idempotente (`create ... if not exists`, `drop policy if exists`). |
| `lib/comments-validation.ts` | Esquemas zod para texto, motivos e IDs. Testeable sin Supabase. |
| `lib/comments-tree.ts` | Helpers puros: construir árbol desde filas planas, normalizar padre/nivel, calcular si aún se puede editar. |
| `lib/comments.ts` | Consulta pública del hilo y del panel; único punto que consume RLS. Solo servidor. |
| `app/[locale]/blog/[slug]/actions.ts` | `addComment`, `editComment`, `reportComment`. |
| `app/[locale]/admin/comments/actions.ts` | `setCommentStatus`, `resolveReports`. |
| `app/[locale]/admin/comments/page.tsx` | Cola de reportes y listado filtrable de comentarios. |
| `components/comments-section.tsx` | Cliente: hilo, formulario, responder/editar/reportar. |
| `components/admin/comments-admin.tsx` | Cliente: tablas de moderación y botones. |

La página pública de artículo renderiza `CommentsSection` **después** de `ArticleView`, pasando `postId`, filas ya cargadas y datos de sesión. La vista previa del editor sigue usando solo `ArticleView`, sin comentarios.

### Modelo de datos

`public.comments`:

| Columna | Tipo / regla |
|---|---|
| `id` | `uuid primary key default gen_random_uuid()` |
| `post_id` | `uuid not null references public.posts(id) on delete cascade` |
| `author_id` | `uuid not null references auth.users(id) on delete cascade` |
| `parent_id` | `uuid references public.comments(id) on delete set null` |
| `depth` | `smallint not null check (depth between 1 and 3)` |
| `author_name` | `text not null` — copiado al crear desde `auth.jwt() ->> 'name'`; si está vacío, desde el local-part de `auth.jwt() ->> 'email'` |
| `body` | `text not null check (char_length(btrim(body)) between 1 and 2000)` |
| `status` | `text not null default 'visible' check (status in ('visible','hidden','deleted'))` |
| `edited_at` | `timestamptz` |
| `hidden_at`, `hidden_by` | `timestamptz`, `uuid references auth.users(id)` |
| `deleted_at`, `deleted_by` | `timestamptz`, `uuid references auth.users(id)` |
| `created_at`, `updated_at` | `timestamptz not null default now()` |

Índice: `comments_post_tree_idx on public.comments (post_id, parent_id, created_at)`.

`public.comment_reports`:

| Columna | Tipo / regla |
|---|---|
| `id` | `uuid primary key default gen_random_uuid()` |
| `comment_id` | `uuid not null references public.comments(id) on delete cascade` |
| `reporter_id` | `uuid not null references auth.users(id) on delete cascade` |
| `reason` | `text not null check (reason in ('spam','abuse','offtopic','other'))` |
| `details` | `text check (char_length(details) <= 500)` |
| `status` | `text not null default 'open' check (status in ('open','resolved'))` |
| `resolved_by`, `resolved_at` | `uuid references auth.users(id)`, `timestamptz` |
| `created_at` | `timestamptz not null default now()` |
| — | `unique (comment_id, reporter_id)` |

Índice: `comment_reports_status_idx on public.comment_reports (status, created_at desc)`.

### Funciones y triggers

1. `public.is_google_auth()`: `stable`, devuelve `coalesce(auth.jwt() -> 'app_metadata' ->> 'provider', '') = 'google'`. Se usa en las policies de escritura. El proveedor ya está restringido a Google en `/auth/signin`.
2. `comments_normalize_tree()` — `before insert or update`:
   - Sin `parent_id`: `depth = 1`.
   - Con `parent_id`: exige que el padre pertenezca al mismo `post_id`; si `parent.depth = 3`, sustituye `parent_id` por `parent.parent_id`; `depth = least(coalesce(parent.depth, 0) + 1, 3)`.
   - En `update` prohíbe cambiar `post_id`, `author_id` o `parent_id`.
   - Si el texto cambia, fija `edited_at = now()`.
3. `comments_sync_count()` — `after insert or update or delete`, `security definer` con `search_path = public`: actualiza `public.posts.comments_count` con `count(*) filter (where status = 'visible')` para el `post_id` afectado (y el antiguo si cambió, aunque el trigger de árbol lo impide).
4. `comments_guard_edit()` — `before update`: si `NEW.body <> OLD.body` y no es admin y `now() > OLD.created_at + interval '15 minutes'`, lanza excepción. Admin solo puede cambiar `status`/campos de moderación; no puede alterar `body`.

### RLS

- `comments select`: público si el post está en `('published','scheduled')`, `published_at <= now()` y existe al menos una traducción con `is_published = true`; también el propio autor; también `is_admin()`.
- `comments insert`: `is_google_auth()` y `author_id = auth.uid()` y post públicamente visible con la misma condición de `select`.
- `comments update` (autor): `author_id = auth.uid()`, `status = 'visible'` y `now() <= created_at + interval '15 minutes'`.
- `comments update` (admin): `is_admin()`; el trigger limita los cambios a moderación.
- `comments delete`: sin policy; el borrado es siempre suave.
- `comment_reports select`: admin o propio reportante.
- `comment_reports insert`: `is_google_auth()`, `reporter_id = auth.uid()`, y el comentario no es del propio usuario.
- `comment_reports update`: solo admin, para resolver.
- `grants`: `select` a anon/authenticated en `comments`; `select, insert, update` a authenticated; en `comment_reports`, `select, insert, update` a authenticated.

### Flujos y errores

| Acción | Efecto |
|---|---|
| `addComment` | Valida zod, obtiene sesión y nombre, inserta; el trigger calcula padre/nivel; revalida la página. |
| `editComment` | Valida texto, pertenencia y ventana; devuelve error concreto si expiró. |
| `reportComment` | Inserta reporte; duplicado devuelve «Ya reportaste este comentario». |
| `setCommentStatus` | Admin cambia `visible`/`hidden`/`deleted`; revalida artículo y panel. Los textos oculto/eliminado se sustituyen por un marcador en el render; las respuestas quedan. |
| `resolveReports` | Admin marca `open → resolved` los reportes de un comentario. |

Si falla la carga de comentarios, el artículo se muestra igual con aviso «Comentarios no disponibles». Los errores de escritura se muestran inline sin recargar la página. Ningún error de comentarios afecta al contenido del artículo.

### Interfaz

`CommentsSection` (`"use client"`): contador (`posts.comments_count`), CTA a `/{locale}/auth/signin?next=...` si no hay usuario, textarea con contador de caracteres, botón «Publicar», lista ordenada por `created_at` ascendente con indentación por `depth`, acciones «Responder», «Editar» (con aviso de tiempo restante) y «Reportar» (selector de motivo + detalle opcional). Estados de texto: `hidden` → «Comentario oculto por moderación»; `deleted` → «Comentario eliminado»; editado → sufijo «(editado)». Sin optimistic UI: `useTransition` y `router.refresh()` tras cada acción.

Claves nuevas en `messages/es.json` y `messages/en.json` bajo `comments` y `adminComments`. El enlace «Disponible en Fase 3» de `/admin` se sustituye por «Comentarios».

### Pruebas y aceptación

**Unitarias (Vitest, RED → GREEN por tarea):**

- `comments-validation.ts`: texto vacío/demasiado largo, UUID inválidos, motivos válidos e inválidos, detalle > 500.
- `comments-tree.ts`: árbol desde filas planas; aplanado del cuarto nivel al tercero; hijos de comentario eliminado conservados; `isEditable` justo antes y justo después de 15 min; `effectiveParent` con padre inexistente.

**Manual / Supabase:** aplicar la migración idempotente; comprobar con anón, usuario Google, usuario no-Google (si existe) y admin: inserción, edición dentro y fuera de ventana, reporte duplicado, ocultar/restaurar/eliminar, contador y RLS. `pnpm test`, `pnpm typecheck` y `pnpm build` en verde.

**Aceptación:** dos cuentas de Google comentan y se responden; el like y compartir siguen pendientes del corte B.

### Límites documentados

El contador no incluye comentarios ocultos o eliminados. El borrado suave conserva `author_name` y `body` en base de datos para el panel, aunque el lector vea solo el marcador. No hay notificación al autor del artículo ni al respondido. El hilo es el mismo en español e inglés, por lo que los textos no se traducen automáticamente.
