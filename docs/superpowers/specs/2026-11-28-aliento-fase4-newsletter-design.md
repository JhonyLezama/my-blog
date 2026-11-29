# Especificación de diseño — Newsletter (Fase 4, corte A)

- Fecha: 2026-11-28
- Estado: aprobada en brainstorming
- Parte de: `docs/superpowers/plans/2026-11-14-aliento-implementation-plan.md` (Fase 4 — Crecimiento)
- Spec general: `docs/superpowers/specs/2026-11-13-aliento-design.md` (decide correos al autor vía Resend)

## Objetivo

Añadir una newsletter bilingüe con doble opt-in y baja en un clic, con un panel de suscriptores para el autor. La confirmación y la baja son automáticas y verificables; los registros SPF/DKIM del dominio de envío se documentan para despliegue manual.

## Alcance

Incluye: alta desde portada y footer, correo de confirmación, confirmación por enlace, baja por enlace en cada correo, vista de suscriptores en `/admin`, claves i18n y documentación DNS.

Excluye: envío de boletines, envío automático al publicar artículos, preferencias de frecuencia, testimonios y versículo del día (se abordan en otros cortes de la Fase 4).

## Criterio de aceptación

- Un lector se suscribe, recibe el correo de confirmación y pasa a `confirmed` al abrir el enlace.
- El enlace de baja de cualquier correo pasa a `unsubscribed` sin iniciar sesión y es idempotente.
- Ningún suscriptor aparece como `confirmed` sin haber confirmado.
- El panel `/{locale}/admin/subscribers` solo es accesible para el autor y muestra los tres estados.
- Los registros SPF/DKIM necesarios para enviar desde el dominio propio están documentados; su verificación es manual.

## Decisiones de arquitectura

- **Tokens opacos en BD**, no JWT/HMAC: `confirm_token` y `unsubscribe_token` son UUID almacenados, revocables y sin secreto que rotar. Un token reutilizado no cambia el estado.
- **Acceso a datos vía funciones `security definer`** con `set search_path = public`; la tabla tiene RLS activo y no concede `insert`/`update`/`delete` a `anon`.
- **Envío desacoplado**: el adaptador `src/lib/newsletter-email.ts` es el único código que llama a la API de Resend; recibe `RESEND_API_KEY` y `NEWSLETTER_FROM_EMAIL` desde el servidor.
- **Respuestas genéricas** en el alta para no revelar si un email ya estaba registrado.
- **Idioma del suscriptor**: `es` o `en`, elegido por la ruta desde la que se suscribe; determina el texto del correo y de las páginas de estado.

## Modelo de datos

Migración `supabase/migrations/20261128000007_fase4_newsletter.sql`, idempotente (`create table if not exists`, `drop policy if exists`, `create or replace function`).

Tabla `public.newsletter_subscribers`:

| Columna | Tipo | Regla |
|---|---|---|
| `id` | `uuid primary key default gen_random_uuid()` | — |
| `email` | `text not null unique` | Minúsculas sin espacios; validado en la función de alta |
| `locale` | `text not null check (locale in ('es','en'))` | — |
| `status` | `text not null check (status in ('pending','confirmed','unsubscribed'))` | — |
| `confirm_token` | `uuid not null unique default gen_random_uuid()` | Se regenera en cada re-suscripción |
| `unsubscribe_token` | `uuid not null unique default gen_random_uuid()` | Se conserva tras la baja para idempotencia |
| `source` | `text not null check (source in ('home','footer'))` | Solo auditoría |
| `consent_at` | `timestamptz not null default now()` | Momento del doble opt-in |
| `created_at` | `timestamptz not null default now()` | — |
| `confirmed_at` | `timestamptz` | Se asigna en la confirmación |
| `unsubscribed_at` | `timestamptz` | Se asigna en la baja |

Funciones:

- `public.newsletter_subscribe(p_email text, p_locale text, p_source text) returns table(id uuid, confirm_token uuid, unsubscribe_token uuid, send_confirmation boolean)` — normaliza el email. Fila nueva: `send_confirmation = true`. Ya `confirmed`: devuelve la fila sin cambios y `send_confirmation = false`. Ya `unsubscribed`: vuelve a `pending`, regenera `confirm_token`, limpia `confirmed_at`/`unsubscribed_at` y devuelve `send_confirmation = true`. Ya `pending`: devuelve la fila sin regenerar tokens y con `send_confirmation = false` (evita correos duplicados por reenvío del formulario). La tabla no permite `select` pública, así que la función entrega los tokens al servidor.
- `public.newsletter_confirm(p_token uuid) returns text` — si la fila está `pending`, la pasa a `confirmed` y fija `confirmed_at`; si ya estaba `confirmed`, no cambia nada; si está `unsubscribed`, no la reactiva. Devuelve el `status` resultante o `not_found`.
- `public.newsletter_unsubscribe(p_token uuid) returns text` — si la fila existe, fija `status = 'unsubscribed'` y `unsubscribed_at`; si ya estaba dada de baja, no cambia nada. Devuelve el `status` resultante o `not_found`.

RLS y grants:

- `alter table public.newsletter_subscribers enable row level security`.
- Política de lectura `for select to authenticated using (public.is_admin())`; sin políticas de insert/update/delete público.
- `grant execute` de `newsletter_subscribe` solo a `service_role` (devuelve tokens: exponerlo a `anon` permitiría confirmar o bajar suscripciones ajenas); `grant execute` de `newsletter_confirm` y `newsletter_unsubscribe` a `anon, authenticated`; `grant select` de la tabla a `authenticated` (protegida por la política). La migración revoca el grant público previo para poder reaplicarse.
- `grant usage on schema public` ya existe en el proyecto.

## Flujo y componentes

1. `src/components/newsletter-form.tsx` (cliente, `"use client"`) muestra email + campo honeypot oculto; usa `useTransition` y llama a `subscribeToNewsletter`.
2. `subscribeToNewsletter` en `src/app/[locale]/newsletter/actions.ts` valida con zod, descarta honeypot, llama a `newsletter_subscribe` con el cliente `service_role` (`SUPABASE_SERVICE_ROLE_KEY`, nunca `anon`), obtiene los tokens y envía el correo de confirmación con el adaptador. Las URLs se construyen con `NEWSLETTER_SITE_URL`, nunca con headers de la petición. Devuelve siempre `{ ok: true }` al cliente, incluso si el email ya existía.
3. `src/lib/newsletter-email.ts` construye `confirmUrl` y `unsubscribeUrl` a partir de `publicBaseUrl` de `src/lib/auth-urls.ts` y envía un correo HTML+texto vía `https://api.resend.com/emails` con `Authorization: Bearer <RESEND_API_KEY>`, `from: NEWSLETTER_FROM_EMAIL`. Las URLs incluyen `?locale=es|en&token=<uuid>`. El enlace de baja se incluye también en el correo de confirmación. El correo solo se envía cuando `newsletter_subscribe` devuelve `send_confirmation = true`.
4. `GET /api/newsletter/confirm?locale=<locale>&token=<uuid>` y `GET /api/newsletter/unsubscribe?locale=<locale>&token=<uuid>` son route handlers que validan el UUID y el idioma (con `es` por defecto), ejecutan la función correspondiente y redirigen (307) a `/{locale}/newsletter/confirmed` o `/{locale}/newsletter/unsubscribed`, con un parámetro de estado que distingue `ok` de `invalid`.
5. Páginas `src/app/[locale]/newsletter/confirmed/page.tsx` y `.../unsubscribed/page.tsx` muestran el resultado con claves `newsletter.*`.
6. La portada `src/app/[locale]/page.tsx` incluye el formulario con `source="home"`; el footer de `src/app/[locale]/layout.tsx` lo incluye con `source="footer"`.
7. `src/app/[locale]/admin/subscribers/page.tsx` usa `requireAdminPage(locale)`, consulta la tabla ordenada por `created_at desc` con filtro opcional `?status=`, y pasa las filas a `src/components/admin/subscribers-admin.tsx` (solo lectura). Se enlaza desde `/admin`.

## Errores y seguridad

- Email: `z.string().trim().toLowerCase().email()`, máximo 254 caracteres; honeypot relleno se ignora silenciosamente.
- Token ausente o con formato inválido: la ruta redirige al estado `invalid` sin ejecutar la función.
- Si Resend falla o falta configuración, la fila permanece `pending`; se escribe `console.error` en el servidor (sin email ni tokens) y la action sigue devolviendo éxito al usuario para no revelar el estado de la suscripción.
- Ninguna clave de API, token ni email de terceros se serializa al cliente.
- No se implementa limitación por IP en este corte; el honeypot y el no reenvío de correos en `pending` mitigan el abuso básico. Queda como mejora futura.

## i18n

Objetos `newsletter` y `adminSubscribers` en `messages/es.json` y `messages/en.json` con exactamente el mismo conjunto de claves. Los textos de correo se derivan directamente de `newsletter.email.*` en el adaptador; las claves son la única fuente de redacción.

## Pruebas

RED→GREEN con Vitest antes de cada implementación:

- `src/lib/newsletter-validation.ts` + test: normalización, longitud, locale y honeypot.
- `src/lib/newsletter-urls.ts` + test: construcción/validación de URLs y UUID de token.
- `src/lib/newsletter-migration.test.ts`: guarda del SQL de tabla, RLS, funciones, tokens únicos y ausencia de políticas públicas de escritura.
- `src/lib/newsletter-email.test.ts`: payload enviado a Resend con `fetch` simulado, idioma y presencia de ambos enlaces.
- Actions con Supabase y adaptador simulados: alta exitosa, email duplicado y honeypot.
- Paridad de claves i18n.
- Formulario y componente de panel con rendering/testing según el patrón existente del repo.

Cierre: `pnpm test`, `pnpm typecheck` y `pnpm build` en verde; smoke HTTP con `pnpm start`: portada y footer contienen el formulario, `/es/admin/subscribers` redirige a signin para anónimo, token inválido no cambia estados y baja válida redirige a la página de estado.

## Verificación manual (fuera de automatización)

- Aplicar la migración en el proyecto Supabase y comprobar RLS con la anon key.
- Configurar `RESEND_API_KEY` y `NEWSLETTER_FROM_EMAIL` con un dominio verificado.
- Publicar los registros SPF/DKIM (y DMARC recomendado) indicados en `docs/newsletter-dns.md` y verificar el dominio en Resend.
- Enviar una alta real y confirmar entrega, confirmación y baja con la cuenta de correo del autor.

## Riesgos mitigados

- **Suscripciones fantasma**: solo se envía correo cuando la función de alta devuelve `send_confirmation = true`; reintentos sobre `pending` o `confirmed` no reenvían.
- **Fuga de estado**: respuestas uniformes en el alta; las páginas de estado no muestran el email.
- **Coste**: un correo por alta nueva; sin campañas automáticas en este corte.
- **Pausa de Supabase**: el formulario muestra un mensaje de error genérico y no crea filas huérfanas.
