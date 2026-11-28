# my-blog

Blog personal **Aliento** — fe, salud y vida cotidiana. Multilingüe (es/en), con panel de administración, comentarios moderados y artículos programados.

## Stack

- Next.js 15 (App Router), React 19 y TypeScript
- Tailwind CSS v4 (el tema vive en `@theme` dentro de `src/app/globals.css`)
- next-intl para las rutas `/es` y `/en`
- Supabase (Auth + Postgres) con `@supabase/ssr`
- next-themes, BlockNote (editor de artículos) y Sentry (opcional)

## Requisitos

- Node.js 20+
- pnpm 12+
- Un proyecto de Supabase

## Puesta en marcha

```powershell
pnpm install
Copy-Item .env.local.example .env.local
# Rellena NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY
pnpm dev
```

Abre <http://localhost:3000/es>. Las migraciones de la base de datos están en `supabase/migrations/`.

## Scripts

| Comando       | Descripción                     |
| ------------- | ------------------------------- |
| `pnpm dev`    | Servidor de desarrollo          |
| `pnpm build`  | Build de producción             |
| `pnpm start`  | Servidor de producción          |
| `pnpm lint`   | Linter                          |
| `pnpm typecheck` | Comprobación de tipos        |
| `pnpm test`   | Pruebas con Vitest              |

## Notas

- Usa **pnpm**, no npm: el repositorio tiene `pnpm-lock.yaml`.
- `.env.local` está ignorado por git; no subas tus credenciales.
- Después de `pnpm build`, reinicia `pnpm start`. Un proceso antiguo sirve HTML con rutas de CSS/JS que ya no existen y la página se ve sin estilos.
