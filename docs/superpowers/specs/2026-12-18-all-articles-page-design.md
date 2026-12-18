# All Articles Page (Blog Index) Design

## Goal

Provide a dedicated page where readers can browse all published articles (not just the 6/24 shown on home), with category/search filtering and date grouping, so the blog scales beyond the home page list.

## Context

- Home (`src/app/[locale]/page.tsx`) fetches up to 24 published posts, shows 1 featured hero and the rest in `PostsFilter` ("Últimas entradas").
- `PostsFilter` (`src/components/posts-filter.tsx`) shows 6 posts initially, supports category pills + text search, and a "Ver más entradas" inline expand button. Grid: 2 cols mobile, 3 cols desktop. No date grouping.
- Post detail route exists at `src/app/[locale]/blog/[slug]/page.tsx`. There is no blog index route (`/ [locale]/blog`).
- Data access uses Supabase server client (`src/lib/supabase/server`) and visibility rules from `src/lib/posts-visibility.ts` / query shape from `src/lib/posts`.
- i18n uses `next-intl` with `messages/es.json` and `messages/en.json`.

## Approved Decisions

- Approach: **A** — new server-rendered blog index page + server action for load-more/filter fetches.
- Route: `/[locale]/blog` (locale-aware, consistent with existing `/[locale]/blog/[slug]`).
- Home: keep current "Ver más entradas" inline behavior and **add** a "Ver todos" link to `/[locale]/blog` (option 1).
- List organization: grouped by date (month/year), e.g. "Diciembre 2026" / "December 2026".
- Grouping applies on mobile and desktop; mobile uses compact headers.
- Pagination: **"Cargar más"** button (append next batch), not numeric pagination.
- Page size: 12 posts per batch.
- Filters: category + search (same concept as home). Filtering/search applies to published posts (server-side via action) so results are not limited to already-loaded items.

## UX / Routes

### Home (`PostsFilter`)

- Keep existing title "Últimas entradas", search, category pills, 6-initial grid, and "Ver más entradas" expand/collapse.
- Add a "Ver todos" link near the section header/actions that navigates to `/[locale]/blog`.
- No change to home data fetching limit (still 24) in this work.

### Blog Index (`/[locale]/blog`)

- Header: page title ("Todos los artículos" / "All articles") and optional short subtitle.
- Controls: search input + category pills (includes "Todos/All").
- Content: posts grouped by month/year, newest first. Each group shows a compact month/year heading followed by a post grid/list using existing `PostCard` styling.
- Footer action: "Cargar más" button when more results exist; disabled/loading state while fetching.
- Empty state: show a clear "no results" message when filters/search return nothing.
- Error state: if load-more/filter fetch fails, show an inline error and keep already-loaded posts visible.

## Architecture / Data Flow

### New files

- `src/app/[locale]/blog/page.tsx` — server component.
  - Validates locale.
  - Fetches initial batch (offset 0, limit 12) of published post translations for the locale with the same visibility rules used on home.
  - Fetches categories used for filter pills (derived from published posts or categories table; implementation should pick the simplest consistent source).
  - Renders page shell and `AllPostsSection` with initial data.

- `src/app/[locale]/blog/actions.ts` — server action(s).
  - `fetchPublishedPosts` (name may vary) accepts `{ locale, offset, limit, categorySlug?, query? }`.
  - Returns `{ items, hasMore }` (and/or next offset) with the post shape needed by `PostCard`/grouping.
  - Applies: locale, `is_published`, public visibility (`statuses` + `published_at <= now`), order by published_at desc, category filter, search (`title`/`excerpt` ilike) when provided.
  - Uses server Supabase client.

- `src/components/all-posts-section.tsx` — client component.
  - Props: initial items, locale, baseUrl, categories, page size.
  - State: items, offset, activeCategory, query, loading, loadingMore, error, hasMore.
  - On category change: reset list to offset 0 and fetch.
  - On search change: debounce lightly, reset to offset 0 and fetch.
  - On "Cargar más": fetch next batch and append.
  - Groups items by month/year key derived from `published_at` (fallback "Sin fecha"/"No date" only if needed; published posts should have dates).
  - Uses `Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' })` for labels.

- `src/lib/posts-grouping.ts` (optional, preferred if non-trivial) — pure helper to group posts by month/year for testability.

### Modified files

- `src/components/posts-filter.tsx` — add "Ver todos" link to `/blog`.
- `messages/es.json` — add keys for blog index / view-all.
- `messages/en.json` — add matching keys.

### Reuse

- Reuse `PostCard` for rendering items.
- Reuse visibility/query patterns from existing home/posts helpers where practical; avoid duplicating visibility rules.

## Data Shape

Blog list item (minimum):

```ts
{
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content_html: string | null;
  reading_minutes: number;
  published_at: string | null;
  cover_path: string | null;
  categories: { slug: string; name_es: string; name_en: string } | null;
}
```

## Error Handling

- Server page: if initial fetch fails, render a safe empty/error state (no crash).
- Server action: return a typed error/result; client shows inline error message and preserves loaded items.
- Disable "Cargar más" while loading; prevent duplicate requests.
- Ignore stale responses when filters/search change rapidly (track latest request).

## i18n

Add keys (exact names can be finalized during implementation, but must exist in both locales):

- `home.viewAll` — "Ver todos" / "View all"
- `blog.allTitle` — "Todos los artículos" / "All articles"
- `blog.allSubtitle` (optional)
- `blog.loadMore` — "Cargar más" / "Load more"
- `blog.loading` — "Cargando…" / "Loading…"
- `blog.empty` — no results message
- `blog.error` — load error message

## Testing

- Unit test for month/year grouping helper (es/en labels/keys, ordering preserved, handles empty list).
- Component/render test for `AllPostsSection` with initial items (renders groups, titles, load-more button when `hasMore`).
- Focused test run for touched tests + `pnpm typecheck`.

## Out of Scope

- Numeric pagination.
- Category-specific routes (`/category/...`).
- Changing home fetch limit or home card layout (except adding "Ver todos" link).
- Infinite scroll.
- Changing `MAX_HOME_HISTORY` / continue-reading behavior.
