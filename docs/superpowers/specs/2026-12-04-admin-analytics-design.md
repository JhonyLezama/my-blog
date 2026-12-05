# Panel de analítica propio (admin)

## Resumen

Agregar un subsistema de analítica propio para el blog (Next.js 15 + Supabase) que registre vistas de artículos y tiempo de lectura, y muestre un panel de resumen privado en `/admin/analytics`.

**Objetivo (confirmado por el usuario):** ver tráfico del sitio en un panel propio dentro del admin (no Google Analytics): cuántos minutos pasan los visitantes, qué blogs leen, ubicación y hora de la visita.

## Decisiones confirmadas

- **Destino:** panel privado en `/admin/analytics` (nuevo enlace en nav admin).
- **Alcance (opción A):** resumen (no listado detallado de visitas).
- **Métrica:** por artículo, vistas y tiempo de lectura (tiempo activo en la página). No seguimiento de identidad de usuario entre sesiones.
- **Ubicación:** captura **silenciosa**. Si el permiso de geolocalización del navegador ya está concedido (`Permissions API`, `state === 'granted'`), se toman coordenadas precisas **sin mostrar prompt**. Si no, aproximación por IP (país/ciudad/región) desde headers geo del servidor. Nunca se pide permiso de forma intrusiva.
- **Privacidad:** no guardar IP cruda, no cookies de tracking, no identificador de persona, no user-agent.
- **Enfoque elegido:** opción 1 (propio y liviano con Supabase), sobre heartbeat periódico (más writes, innecesario para el tamaño del blog).

## Arquitectura

### 1) Modelo de datos (migración Supabase)

Nueva tabla `page_views` (una fila por vista de artículo):

| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid PK | Generado en cliente (`crypto.randomUUID()`) para poder actualizar duración al salir |
| `post_id` | uuid nullable, FK `posts.id` ON DELETE SET NULL | Referencia al post |
| `post_slug` | text not null | Slug leído |
| `locale` | text not null | `es` / `en` |
| `path` | text not null | Ruta vista (ej. `/es/blog/mi-slug`) |
| `started_at` | timestamptz not null default now() | Hora de la visita |
| `duration_seconds` | integer not null default 0 | Tiempo activo de lectura |
| `country` | text nullable | Aproximación por IP |
| `region` | text nullable | Aproximación por IP |
| `city` | text nullable | Aproximación por IP |
| `lat` | double precision nullable | Solo si permiso ya concedido |
| `lng` | double precision nullable | Solo si permiso ya concedido |
| `location_source` | text not null default `'ip'` | `'ip'` o `'browser'` |

Índices: `started_at`, `post_slug`, `(country, city)`.

RLS/acceso:
- Inserción y actualización de `duration_seconds`: realizadas por el route handler en servidor (usando cliente Supabase del servidor). La tabla no queda abierta a escritura pública directa; el endpoint valida y controla los writes.
- Lectura/agregación: solo admin.

La migración incluye también funciones SQL (RPC) para agregaciones del panel (`GROUP BY` por día, hora, país/ciudad, post) para evitar lógica de agregación frágil en cliente.

### 2) Captura (cliente) + API

**Componente cliente:** `src/components/article-tracker.tsx`, montado solo en la página de artículo (`src/app/[locale]/blog/[slug]/page.tsx`). Props: `postId`, `slug`, `locale`.

Flujo:
1. **Al montar:** genera `viewId`, captura `startedAt`. Consulta `navigator.permissions.query({name:'geolocation'})`; solo si `state === 'granted'` obtiene coords con `getCurrentPosition` (timeout corto, sin prompt). Envía `POST /api/analytics/track` con `{ id, postId, postSlug, locale, path, startedAt, lat?, lng? }`.
2. **Tiempo activo:** acumula segundos mientras `document.visibilityState === 'visible'`; pausa/reanuda con `visibilitychange`.
3. **Al salir:** en `pagehide` / `visibilitychange` hidden envía `{ id, durationSeconds }` con `navigator.sendBeacon` (fallback `fetch` con `keepalive`). Fire-and-forget.

**Endpoint:** `src/app/api/analytics/track/route.ts`
- Acepta dos payloads validados con zod: creación de vista y actualización de duración.
- Crea fila / actualiza `duration_seconds` (capado 0–14400 s / 4h).
- Deriva geo aproximada desde headers: `x-vercel-ip-country`, `x-vercel-ip-country-region`, `x-vercel-ip-city` (decodifica valores URL-encoded). Si no existen (local), queda `null`.
- Usa cliente Supabase server-side. Sin auth de usuario (tráfico público) pero con validación estricta de forma/tipos.

### 3) Panel admin

**Ruta:** `src/app/[locale]/admin/analytics/page.tsx` (server component) + tarjeta/enlace "Analítica" en el panel `/admin` (y enlace de navegación si existe).

**UI (resumen, opción A), cards con iconos:**
- Tarjetas de totales: visitas totales, tiempo total de lectura (min), promedio por vista, artículos únicos leídos.
- Artículos más leídos (top 10): título/slug, vistas, tiempo promedio, tiempo total.
- Gráfico por día (últimos 30 días): barras simples SVG/CSS (sin librería externa).
- Distribución por hora (0–23): barras por hora de visita.
- Ubicación: top países/ciudades por visitas.

**Datos:** `src/lib/analytics.ts` (consultas/RPC server-side). Estados: vacío y error básico. Textos i18n en `messages/es.json` y `messages/en.json`.

### 4) Errores, límites y pruebas

- **Resiliencia:** el tracker no bloquea el render y traga errores (`try/catch`); fallos de tracking no afectan la lectura.
- **Validación:** zod; UUID válido; duración capada; solo campos esperados.
- **Ubicación silenciosa:** solo con permiso ya concedido; timeout; cualquier fallo => fallback IP/`null`.
- **Pruebas (vitest):** validación de payloads, cap/normalización de duración, parseo de headers geo, helpers de formato (minutos). Sin e2e.
- **YAGNI:** sin tiempo real, sin sesiones de usuario, sin mapa interactivo, sin exportación, sin listado detallado de visitas.

## Archivos previstos

- `supabase/migrations/<timestamp>_page_views_analytics.sql` (tabla + índices + RLS/policies + RPCs)
- `src/app/api/analytics/track/route.ts`
- `src/components/article-tracker.tsx`
- `src/lib/analytics.ts` (helpers/queries/parseo)
- `src/lib/analytics.test.ts` (tests vitest)
- `src/app/[locale]/admin/analytics/page.tsx`
- Modificar: `src/app/[locale]/blog/[slug]/page.tsx` (montar tracker)
- Modificar: nav admin para enlace "Analítica"
- Modificar: `messages/es.json`, `messages/en.json`

## Fuera de alcance

- Google Analytics / herramientas externas.
- Listado detallado de visitas individuales.
- Tracking cross-session de usuarios identificados.
- Mapa interactivo.
- Consent banner de ubicación (se usa modo silencioso). 
