# Especificación de diseño — Avatar del autor en comentarios (Fase 3-A, extensión)

- Fecha: 2026-11-28
- Estado: aprobada en brainstorming (secciones «datos» y «render/pruebas» aprobadas por el usuario)
- Relación: extiende `docs/superpowers/specs/2026-11-28-aliento-fase3-comentarios-design.md`
- Alcance: mostrar la foto del autor, o sus iniciales, en el hilo público de comentarios
- Fuera de alcance: likes, reacciones con emoji, compartir y recomendaciones. El usuario acordó darles una spec propia (corte B), no mezclarla con este cambio.

## Objetivo

Que cada comentario del hilo público muestre quién lo escribió con un avatar pequeño: la foto de Google copiada al crear el comentario, o un círculo con la inicial y un color estable cuando no hay foto o esta no carga.

### Criterios de aceptación

1. Un comentario creado por un usuario de Google con foto muestra esa foto en el hilo de `/es` y `/en`.
2. Si el JWT no trae foto, o la imagen externa falla al cargar, se muestra la inicial del `author_name` con un color derivado de `author_id`.
3. La foto se copia al insertar: cambiar la foto de la cuenta Google no cambia comentarios antiguos.
4. El cuerpo sigue siendo texto plano, los marcadores de `hidden`/`deleted` y las respuestas siguen iguales; el panel `/admin/comments` no cambia.
5. Si la migración aún no se aplicó, el campo llega ausente y se ve el fallback sin romper el artículo ni el hilo.

## Decisiones aprobadas

| Decisión | Elección | Alternativa descartada |
|---|---|---|
| Origen de la foto | Copiar del JWT al insertar (`user_metadata.avatar_url`, fallback `user_metadata.picture`) | Leer `user_metadata` en el render (la foto cambiaría con la sesión y no sirve para otros autores) |
| Sin foto | Inicial de `author_name` + color estable por `author_id` | Icono genérico o no mostrar nada |
| Dónde se ve | Solo el hilo público (`CommentsSection`) | También en `CommentsAdmin` |
| Render de la imagen | `<img>` simple de 32 px, `alt=""`, `loading="lazy"`, `referrerPolicy="no-referrer"` | `next/image` con `remotePatterns` para Google |
| Migración | Archivo nuevo `20261128000005_comments_avatars.sql`, idempotente | Editar la migración 04, ya aplicada en Supabase |

## Modelo de datos

La migración 05 añade a `public.comments`:

| Columna | Tipo / regla |
|---|---|
| `author_avatar_url` | `text` nullable, `check (author_avatar_url is null or char_length(author_avatar_url) <= 2048)` |

Cambios en la misma migración, todos idempotentes:

1. `comments_normalize_tree()` pasa a copiar en INSERT (solo cuando `not public.is_admin()`):
   `nullif(btrim(coalesce(auth.jwt() -> 'user_metadata' ->> 'avatar_url', auth.jwt() -> 'user_metadata' ->> 'picture')), '')`, y guarda el valor solo si empieza por `https://`; si no, `null`.
2. El guard de UPDATE de `comments_normalize_tree()` añade `NEW.author_avatar_url is distinct from OLD.author_avatar_url` a la lista de campos inmutables, junto a `author_name`, `post_id`, `author_id`, `parent_id`, `created_at`, `depth` e `id`. Así un autor no puede cambiar su avatar por REST.
3. `comments_public` se recrea exponiendo `author_avatar_url`; el enmascaramiento de `body` para `hidden`/`deleted` no cambia.
4. No hay cambios de RLS ni de grants: la tabla base sigue siendo privada y la vista pública sigue siendo el único acceso anónimo al hilo.

Los comentarios ya existentes conservan `author_avatar_url = null` y muestran iniciales. No se hace backfill: no hay foto histórica fiable en la BD.

## Helpers y componente

`src/lib/comments-avatar.ts` exporta una función pura:

```ts
avatarFor(row: {
  authorId: string;
  authorName: string;
  authorAvatarUrl?: string | null;
}): { url: string | null; initials: string; color: string }
```

- `url`: recorta espacios y devuelve el valor solo si empieza por `https://`; si no, `null`.
- `initials`: `authorName.trim().charAt(0).toUpperCase()`; si el resultado es vacío, `?`.
- `color`: `hsl(<hue> 45% 42%)`, con `<hue> = hashDe32Bits(authorId) % 360` usando una suma determinista de códigos de carácter. El mismo `authorId` produce siempre el mismo color.

`CommentAvatar` vive en `src/components/comments-section.tsx` y recibe `{ authorId, authorName, avatarUrl }`. Usa `useState` local para marcar `onError` y caer al círculo de iniciales. El `<img>` y el círculo son decorativos (`alt=""` / `aria-hidden="true"`) porque el nombre ya aparece al lado: no hacen falta claves i18n nuevas.

`CommentRow` en `src/lib/comments-tree.ts` añade `author_avatar_url?: string | null` y `COMMENT_COLUMNS` en `src/lib/comments.ts` incluye la columna. El panel de moderación usa el mismo `COMMENT_COLUMNS`, pero no renderiza el avatar.

## Pruebas y verificación

- `src/lib/comments-avatar.test.ts` (RED → GREEN): acepta `https`, rechaza `http`, `javascript:` y espacios; inicial con acento; fallback `?`; mismo `authorId` → mismo color.
- `src/lib/comments-avatar-migration.test.ts` (RED → GREEN): guarda de texto del SQL que comprueba `add column if not exists author_avatar_url`, el `coalesce` de `avatar_url`/`picture`, la inmutabilidad en UPDATE y la columna en `comments_public`.
- `pnpm test`, `pnpm typecheck` y `pnpm build` en verde.
- Smoke: artículo publicado con comentarios → avatar o iniciales visibles; recarga mantiene el resultado; `/es/admin/comments` sigue igual.

El usuario aplica la migración 05 en Supabase SQL Editor. Sin ella, `avatarFor` recibe `undefined` y muestra iniciales: degradado esperado, no un error.

## Aceptación manual

Publicar un comentario con una cuenta Google con foto y otro con una cuenta sin foto (o con URL rota). Comprobar que el primero muestra la imagen, el segundo la inicial con color, y que ambos siguen teniendo «Responder/Editar/Reportar» y el contador correcto.

## Límites documentados

La foto es una instantánea tomada al crear el comentario; no se actualiza. Se usa `<img>` sin optimizar porque son imágenes pequeñas y externas. No hay subida de imágenes a Storage ni edición del avatar por parte del autor. Las reacciones y los likes se diseñarán en una spec separada.
