# Admin Analytics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a private `/admin/analytics` dashboard that tracks article views, active reading time, visit hour, and visitor location (silent precise geolocation when already granted, otherwise IP geo approximation).

**Architecture:** A client `ArticleTracker` mounted on blog post pages records a view via `POST /api/analytics/track` and sends active reading duration on exit with `sendBeacon`. The route handler validates payloads with zod and writes to a Supabase `page_views` table using the server admin client; the admin page reads aggregated stats through SQL RPC functions. No external analytics, no cookies, no raw IP storage.

**Tech Stack:** Next.js 15 (App Router), TypeScript, Supabase (`@supabase/supabase-js` admin client + SQL migrations/RPC), zod, vitest, next-intl, Tailwind CSS.

**Spec:** `docs/superpowers/specs/2026-12-04-admin-analytics-design.md`

## Global Constraints

- Stack and project conventions: Next.js 15 + TypeScript + Supabase + next-intl + Tailwind; follow existing admin page patterns (`src/app/[locale]/admin/page.tsx`, `src/app/[locale]/admin/*/page.tsx`).
- No Google Analytics / no external analytics service.
- No raw IP stored, no tracking cookies, no user-agent stored, no cross-session person identifier.
- Geolocation must be silent: only read browser position when `navigator.permissions.query({name:'geolocation'})` resolves to `state === 'granted'`; never trigger a permission prompt.
- Tracking must be fire-and-forget and never break article reading.
- Duration is active time (pause when tab hidden) and capped at `14400` seconds (4 hours).
- Admin panel scope is option A (summary only): totals, top articles, by day, by hour, by location. Cards use icons.
- i18n: add strings in both `messages/es.json` and `messages/en.json`.
- TDD for pure logic (vitest). SQL migration is verified by review + typecheck/build.

## Review Focus

- Start/end payload confusion: a request missing `kind` or with wrong shape must be rejected (400) and must not write partial rows.
- Duration abuse: negative/NaN/huge durations must clamp to `0..14400`, not overflow or throw.
- Geolocation prompt leak: client must never call `getCurrentPosition` unless permission state is already `granted`.
- Tracker failure isolation: network/storage errors must be swallowed; article render must not depend on tracking.
- Admin empty state: zero rows must render a clean empty/zero dashboard (no NaN, no crashes).

---

## File Structure

- Create: `src/lib/analytics.ts` — pure helpers (payload schemas/parse, duration cap, geo header parse, minutes formatting).
- Create: `src/lib/analytics.test.ts` — vitest unit tests for the helpers.
- Create: `supabase/migrations/20261204000012_page_views_analytics.sql` — `page_views` table, indexes, RLS, aggregation RPCs.
- Create: `src/app/api/analytics/track/route.ts` — POST handler for start/end tracking events.
- Create: `src/components/article-tracker.tsx` — client component that records view + active duration.
- Create: `src/app/[locale]/admin/analytics/page.tsx` — admin summary dashboard.
- Modify: `src/app/[locale]/blog/[slug]/page.tsx` — mount `ArticleTracker` on article pages.
- Modify: `src/app/[locale]/admin/page.tsx` — add "Analítica" dashboard card/link.
- Modify: `messages/es.json`, `messages/en.json` — `adminAnalytics` strings.

Responsibilities stay separated: pure logic in `src/lib/analytics.ts`; persistence in route/migration; capture in component; reporting in admin page.

### Task 1: Analytics pure helpers (TDD)

**Files:**
- Create: `src/lib/analytics.ts`
- Test: `src/lib/analytics.test.ts`

**Interfaces:**
- Consumes: nothing (pure).
- Produces (used by later tasks):
  - `capDurationSeconds(value: unknown): number` (clamps to int `0..14400`)
  - `parseGeoHeaders(headers: Headers): { country: string | null; region: string | null; city: string | null }`
  - `trackStartSchema`, `trackEndSchema`, `parseTrackPayload(input: unknown)` (zod; discriminated by `kind: "start" | "end"`)
  - `formatReadingMinutes(seconds: number): string` (e.g. `1.5 min`, `0 min`)

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "vitest";
import {
  capDurationSeconds,
  formatReadingMinutes,
  parseGeoHeaders,
  parseTrackPayload,
} from "./analytics";

describe("capDurationSeconds", () => {
  it("caps and normalizes", () => {
    expect(capDurationSeconds(30)).toBe(30);
    expect(capDurationSeconds(999999)).toBe(14400);
    expect(capDurationSeconds(-5)).toBe(0);
    expect(capDurationSeconds(12.9)).toBe(12);
    expect(capDurationSeconds("x")).toBe(0);
  });
});

describe("parseGeoHeaders", () => {
  it("reads vercel geo headers and decodes city", () => {
    const headers = new Headers({
      "x-vercel-ip-country": "CO",
      "x-vercel-ip-country-region": "DC",
      "x-vercel-ip-city": "Bogot%C3%A1",
    });
    expect(parseGeoHeaders(headers)).toEqual({ country: "CO", region: "DC", city: "Bogotá" });
  });

  it("returns nulls when missing", () => {
    expect(parseGeoHeaders(new Headers())).toEqual({ country: null, region: null, city: null });
  });
});

describe("parseTrackPayload", () => {
  it("accepts a start payload", () => {
    const result = parseTrackPayload({
      kind: "start",
      id: "550e8400-e29b-41d4-a716-446655440000",
      postId: "550e8400-e29b-41d4-a716-446655440001",
      postSlug: "mi-post",
      locale: "es",
      path: "/es/blog/mi-post",
      startedAt: "2026-12-04T10:00:00.000Z",
      lat: 4.711,
      lng: -74.0721,
    });
    expect(result.success).toBe(true);
  });

  it("accepts an end payload and rejects bad shape", () => {
    expect(
      parseTrackPayload({ kind: "end", id: "550e8400-e29b-41d4-a716-446655440000", durationSeconds: 45 })
        .success
    ).toBe(true);
    expect(parseTrackPayload({ kind: "end", id: "no-uuid", durationSeconds: 45 }).success).toBe(false);
    expect(parseTrackPayload({ foo: "bar" }).success).toBe(false);
  });
});

describe("formatReadingMinutes", () => {
  it("formats seconds as minutes", () => {
    expect(formatReadingMinutes(0)).toBe("0 min");
    expect(formatReadingMinutes(90)).toBe("1.5 min");
    expect(formatReadingMinutes(60)).toBe("1 min");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/lib/analytics.test.ts`
Expected: FAIL (module `./analytics` not found / missing exports).

- [ ] **Step 3: Implement helpers in `src/lib/analytics.ts`**

Implement:
- `export const MAX_DURATION_SECONDS = 14400;`
- `export function capDurationSeconds(value: unknown): number` — coerce number, non-finite => 0, floor, clamp `0..MAX_DURATION_SECONDS`.
- `export function parseGeoHeaders(headers: Headers): { country: string | null; region: string | null; city: string | null }` — read `x-vercel-ip-country`, `x-vercel-ip-country-region`, `x-vercel-ip-city`; decode city with `decodeURIComponent` in try/catch; empty => null.
- zod schemas: `trackStartSchema` (`kind:'start'`, `id` uuid, `postId` uuid, `postSlug` non-empty string, `locale` enum `['es','en']`, `path` string starting with `/`, `startedAt` datetime string, optional `lat` number -90..90, optional `lng` number -180..180) and `trackEndSchema` (`kind:'end'`, `id` uuid, `durationSeconds` number). `export const trackPayloadSchema = z.discriminatedUnion('kind', [trackStartSchema, trackEndSchema]);`
- `export function parseTrackPayload(input: unknown)` returns `trackPayloadSchema.safeParse(input)`.
- `export function formatReadingMinutes(seconds: number): string` — minutes with one decimal when needed, suffix ` min` (e.g. `0 min`, `1 min`, `1.5 min`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/lib/analytics.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/analytics.ts src/lib/analytics.test.ts
git commit -m "feat(analytics): add tracking payload and geo helpers"
```

### Task 2: Database migration (table + RPCs)

**Files:**
- Create: `supabase/migrations/20261204000012_page_views_analytics.sql`

**Interfaces:**
- Produces:
  - Table `public.page_views` (columns per spec).
  - RPCs (security definer, `revoke/ grant execute` to `authenticated`; reads used by admin server client): `analytics_totals()`, `analytics_top_posts(limit_count int default 10)`, `analytics_by_day(days int default 30)`, `analytics_by_hour()`, `analytics_by_location(limit_count int default 10)`.
  - Admin read access via RLS policy for admin role (match existing admin pattern: admins can select; service role bypasses RLS for writes).

- [ ] **Step 1: Write the migration**

Create `supabase/migrations/20261204000012_page_views_analytics.sql` containing:
- `create table if not exists public.page_views (...)` with exact columns/defaults from spec (`id uuid primary key`, `post_id uuid references public.posts(id) on delete set null`, `post_slug text not null`, `locale text not null`, `path text not null`, `started_at timestamptz not null default now()`, `duration_seconds integer not null default 0`, `country text`, `region text`, `city text`, `lat double precision`, `lng double precision`, `location_source text not null default 'ip'`).
- Indexes: `page_views_started_at_idx` on `(started_at desc)`, `page_views_post_slug_idx` on `(post_slug)`, `page_views_country_city_idx` on `(country, city)`.
- `alter table public.page_views enable row level security;`
- RLS: select policy for admins only (using existing project convention; check `profiles` role = 'admin' for `auth.uid()`), e.g. policy name `"Analytics: admin read"` on `page_views` for select to authenticated using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')). No anon/authenticated insert/update policies (writes go through service-role admin client which bypasses RLS).
- RPCs (all `language sql stable` unless noted) returning named columns:
  - `analytics_totals()` returns one row: `total_views bigint`, `total_seconds bigint`, `avg_seconds numeric`, `unique_posts bigint`.
  - `analytics_top_posts(limit_count int default 10)` returns `post_slug text, locale text, views bigint, total_seconds bigint, avg_seconds numeric` grouped by post_slug, locale ordered by views desc.
  - `analytics_by_day(days int default 30)` returns `day date, views bigint` for last `days` days (including days with 0 via generate_series) ordered asc.
  - `analytics_by_hour()` returns `hour int, views bigint` for hours 0-23 (generate_series) ordered asc.
  - `analytics_by_location(limit_count int default 10)` returns `country text, city text, views bigint` grouped by country, city ordered by views desc.
- `grant execute` on each function to `authenticated`; `revoke all` from `anon` on `page_views`.

Use `create or replace function` and `drop policy if exists` for idempotency (match existing migration style).

- [ ] **Step 2: Self-check the migration**

Run: `Get-Content supabase/migrations/20261204000012_page_views_analytics.sql | Select-String -Pattern "page_views|analytics_totals|analytics_top_posts|analytics_by_day|analytics_by_hour|analytics_by_location|enable row level security"`
Expected: all names present.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20261204000012_page_views_analytics.sql
git commit -m "feat(analytics): add page_views table and aggregation RPCs"
```

### Task 3: Track API route

**Files:**
- Create: `src/app/api/analytics/track/route.ts`

**Interfaces:**
- Consumes: `parseTrackPayload`, `capDurationSeconds`, `parseGeoHeaders` from `src/lib/analytics.ts`; `createAdminClient` from `src/lib/supabase/admin`.
- Produces: `POST` route that accepts start/end JSON and returns `204 No Content` on success, `400` on invalid payload, `500` on DB error (logged server-side, generic message).

- [ ] **Step 1: Write the route handler**

Implement `src/app/api/analytics/track/route.ts`:
- `export const runtime = "nodejs";` (consistent with other API routes in repo).
- `export async function POST(request: Request)`:
  - parse JSON in try/catch; invalid JSON => `400`.
  - `const parsed = parseTrackPayload(body);` if `!parsed.success` => `400`.
  - `const admin = await createAdminClient();`
  - if `parsed.data.kind === "start"`: derive geo via `parseGeoHeaders(request.headers)`; insert into `page_views` `{ id: data.id, post_id: data.postId, post_slug: data.postSlug, locale: data.locale, path: data.path, started_at: data.startedAt, duration_seconds: 0, country, region, city, lat: data.lat ?? null, lng: data.lng ?? null, location_source: data.lat != null && data.lng != null ? 'browser' : 'ip' }`. On error log and return `500`.
  - if `parsed.data.kind === "end"`: update `page_views` set `duration_seconds = capDurationSeconds(data.durationSeconds)` where `id = data.id`. On error log and return `500`.
  - return `new Response(null, { status: 204 })`.

Keep it small; no auth required (public traffic). Do not store/read IP.

- [ ] **Step 2: Typecheck**

Run: `npm run typecheck`
Expected: PASS (no type errors).

- [ ] **Step 3: Commit**

```bash
git add src/app/api/analytics/track/route.ts
git commit -m "feat(analytics): add track API route"
```

### Task 4: Article tracker component + wiring

**Files:**
- Create: `src/components/article-tracker.tsx`
- Modify: `src/app/[locale]/blog/[slug]/page.tsx`

**Interfaces:**
- Consumes: browser APIs (`navigator.permissions`, `navigator.geolocation`, `navigator.sendBeacon`, `visibilitychange`/`pagehide`).
- Produces: `<ArticleTracker postId={...} postSlug={...} locale={...} />` client component.

- [ ] **Step 1: Create `src/components/article-tracker.tsx`**

`"use client";` component:
- Props `{ postId: string; postSlug: string; locale: string }`.
- On mount: generate `id = crypto.randomUUID()` (fallback to time+random if unavailable), `startedAt = new Date().toISOString()`, `path = window.location.pathname`.
- Resolve precise coords silently: if `navigator.permissions?.query` exists, query `{ name: 'geolocation' as PermissionName }`; only when `state === 'granted'` call `getCurrentPosition` wrapped in a Promise with `{ timeout: 3000, maximumAge: 300000 }`; on any error return `null`. Never call when not granted.
- `POST /api/analytics/track` JSON `{ kind:'start', id, postId, postSlug, locale, path, startedAt, lat?, lng? }` (fire-and-forget, catch).
- Track active time: `let accumulated = 0; let visibleSince = Date.now();` on `visibilitychange` if hidden add delta and send end; if visible reset `visibleSince`. On `pagehide` send end.
- `sendEnd()` computes total active seconds (`accumulated + delta if visible`), caps client-side to 14400, builds JSON `{ kind:'end', id, durationSeconds }`; uses `navigator.sendBeacon('/api/analytics/track', new Blob([json], {type:'application/json'}))` else `fetch` with `keepalive:true`; guard so it only sends once.
- Entire effect body in try/catch; no UI rendered (`return null`).

- [ ] **Step 2: Mount tracker in `src/app/[locale]/blog/[slug]/page.tsx`**

- Add import: `import { ArticleTracker } from "@/components/article-tracker";`
- Render `<ArticleTracker postId={post.id} postSlug={post.slug} locale={locale} />` inside the page (near top of the returned fragment/content), so it runs on article views only.

- [ ] **Step 3: Typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/components/article-tracker.tsx src/app/[locale]/blog/[slug]/page.tsx
git commit -m "feat(analytics): track article views and reading time"
```

### Task 5: Admin analytics dashboard + nav + i18n

**Files:**
- Create: `src/app/[locale]/admin/analytics/page.tsx`
- Modify: `src/app/[locale]/admin/page.tsx`
- Modify: `messages/es.json`
- Modify: `messages/en.json`

**Interfaces:**
- Consumes: `requireAdminPage` from `src/lib/admin` (auth+admin guard, returns Supabase client) and `isLocale` from `src/lib/i18n`; `formatReadingMinutes` from `src/lib/analytics.ts`; `getTranslations` from `next-intl/server`.
- Produces: `/admin/analytics` summary page and dashboard card link.

- [ ] **Step 1: Add i18n strings**

Add `adminAnalytics` key in both `messages/es.json` and `messages/en.json` (same shape):

`es.json`:
```json
"adminAnalytics": {
  "title": "Analítica",
  "desc": "Visitas, tiempo de lectura, ubicación y horas de mayor tráfico.",
  "totalViews": "Visitas",
  "totalMinutes": "Minutos de lectura",
  "avgMinutes": "Promedio por vista",
  "uniquePosts": "Artículos leídos",
  "topPosts": "Artículos más leídos",
  "views": "Vistas",
  "avg": "Promedio",
  "total": "Total",
  "byDay": "Visitas por día (últimos 30 días)",
  "byHour": "Horas de mayor lectura",
  "byLocation": "Ubicación",
  "country": "País",
  "city": "Ciudad",
  "noData": "Aún no hay datos de analítica.",
  "minutesSuffix": "min"
}
```

`en.json`:
```json
"adminAnalytics": {
  "title": "Analytics",
  "desc": "Visits, reading time, location, and peak traffic hours.",
  "totalViews": "Views",
  "totalMinutes": "Reading minutes",
  "avgMinutes": "Avg per view",
  "uniquePosts": "Articles read",
  "topPosts": "Most read articles",
  "views": "Views",
  "avg": "Average",
  "total": "Total",
  "byDay": "Views by day (last 30 days)",
  "byHour": "Peak reading hours",
  "byLocation": "Location",
  "country": "Country",
  "city": "City",
  "noData": "No analytics data yet.",
  "minutesSuffix": "min"
}
```

- [ ] **Step 2: Create `src/app/[locale]/admin/analytics/page.tsx`**

Server component following admin sub-page pattern (`force-dynamic`, `requireAdminPage(locale)` from `src/lib/admin`, `isLocale` guard). Fetch via Supabase RPCs in parallel: `analytics_totals`, `analytics_top_posts` `{ limit_count: 10 }`, `analytics_by_day` `{ days: 30 }`, `analytics_by_hour`, `analytics_by_location` `{ limit_count: 10 }`. Use `getTranslations("adminAnalytics")` / `getTranslations("nav")` as needed.

Render:
- Header: back link to `/admin`, title `Analítica` (uses `getTranslations("adminAnalytics")`).
- 4 summary cards (with icons, `border-line bg-surface rounded-xl`) showing totals/avg/unique posts. Use inline SVG icons (eye/clock/chart/book style) consistent with admin look.
- "Top posts" table/list.
- "By day" simple bar chart (div/SVG bars; height proportional to max; show date label sparse).
- "By hour" 0-23 bar chart.
- "By location" list/table (country/city/views).
- Empty state when `total_views === 0`.

Keep formatting helpers local/simple; use `formatReadingMinutes` for seconds. Handle null RPC results as empty arrays/zeros.

- [ ] **Step 3: Add dashboard card in `src/app/[locale]/admin/page.tsx`**

- Add `const tAnalytics = useTranslations("adminAnalytics");`
- Add a new `<Link href="/admin/analytics" ...>` card in the admin sections grid (same style as existing cards) with title `tAnalytics("title")` and desc `tAnalytics("desc")`. Use `hover:border-olive` (or terracotta) consistent with others.

- [ ] **Step 4: Typecheck and tests**

Run: `npm run typecheck && npm run test -- src/lib/analytics.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/[locale]/admin/analytics/page.tsx src/app/[locale]/admin/page.tsx messages/es.json messages/en.json
git commit -m "feat(analytics): add admin analytics dashboard"
```

### Task 6: Final verification

**Files:**
- No code changes expected.

- [ ] **Step 1: Run full tests**

Run: `npm run test`
Expected: PASS (all existing + new analytics tests).

- [ ] **Step 2: Run typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 3: Run lint (if configured cleanly)**

Run: `npm run lint`
Expected: PASS or only pre-existing warnings unrelated to this change.

- [ ] **Step 4: Confirm spec/plan constraints are satisfied (manual checklist)**

- Tracker is client-only, fire-and-forget, no prompt for geolocation.
- Route validates payloads and caps duration.
- Migration has table + indexes + RLS + RPCs.
- Admin page shows option A summary with icons and empty state.
- No raw IP/cookies/person id stored.

- [ ] **Step 5: Commit any small fix from verification (if needed)**

Only if verification required a fix; commit with a clear message.
