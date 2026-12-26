import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/admin";
import { isLocale } from "@/lib/i18n";
import { ArticlesAdmin, type ArticleRow } from "@/components/admin/articles-admin";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;
const STATUSES = ["all", "published", "draft", "scheduled", "archived"] as const;
type StatusFilter = (typeof STATUSES)[number];

function parsePositiveInt(value: string | undefined, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.floor(n);
}

function getDateRange(year: number, month?: number): { start: string; end: string } | null {
  if (!Number.isFinite(year) || year < 2000 || year > 2100) return null;
  if (month && Number.isFinite(month) && month >= 1 && month <= 12) {
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 1));
    return { start: start.toISOString(), end: end.toISOString() };
  }
  const start = new Date(Date.UTC(year, 0, 1));
  const end = new Date(Date.UTC(year + 1, 0, 1));
  return { start: start.toISOString(), end: end.toISOString() };
}

function escapeIlike(value: string): string {
  return value.replace(/[\\%_(),.]/g, (char) => `\\${char}`);
}

export default async function ArticlesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    status?: string;
    q?: string;
    year?: string;
    month?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const sp = await searchParams;
  const status: StatusFilter = STATUSES.includes(sp.status as StatusFilter)
    ? (sp.status as StatusFilter)
    : "all";
  const q = (sp.q ?? "").trim();
  const year = sp.year ? parsePositiveInt(sp.year, 0) : 0;
  const month = sp.month ? parsePositiveInt(sp.month, 0) : 0;
  const sort: "asc" | "desc" = sp.sort === "asc" ? "asc" : "desc";
  const requestedPage = parsePositiveInt(sp.page, 1);

  const supabase = await requireAdminPage(locale, "/admin/articles");

  let matchingIds: string[] | null = null;
  if (q) {
    const pattern = `%${escapeIlike(q)}%`;
    const [{ data: byTitle }, { data: bySlug }] = await Promise.all([
      supabase.from("post_translations").select("post_id").ilike("title", pattern),
      supabase.from("post_translations").select("post_id").ilike("slug", pattern),
    ]);
    const ids = [
      ...((byTitle ?? []) as Array<{ post_id: string }>),
      ...((bySlug ?? []) as Array<{ post_id: string }>),
    ].map((m) => m.post_id);
    matchingIds = Array.from(new Set(ids));
    if (matchingIds.length === 0) {
      return (
        <ArticlesAdmin
          locale={locale}
          rows={[]}
          total={0}
          page={1}
          pageSize={PAGE_SIZE}
          filters={{ status, q, year: year || undefined, month: month || undefined, sort }}
        />
      );
    }
  }

  let query = supabase
    .from("posts")
    .select(
      "id, status, updated_at, published_at, scheduled_for, post_translations(locale, title, slug, is_published)",
      { count: "exact" }
    )
    .order("updated_at", { ascending: sort === "asc" });

  if (status !== "all") {
    query = query.eq("status", status);
  }

  if (matchingIds) {
    query = query.in("id", matchingIds);
  }

  if (year) {
    const range = getDateRange(year, month || undefined);
    if (range) {
      query = query.gte("updated_at", range.start).lt("updated_at", range.end);
    }
  }

  const from = (requestedPage - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  const { data, count } = await query.range(from, to);

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);

  // If requested page was out of range, refetch the last valid page.
  let rows = (data ?? []) as unknown as ArticleRow[];
  if (page !== requestedPage && total > 0) {
    const safeFrom = (page - 1) * PAGE_SIZE;
    let retry = supabase
      .from("posts")
      .select(
        "id, status, updated_at, published_at, scheduled_for, post_translations(locale, title, slug, is_published)"
      )
      .order("updated_at", { ascending: sort === "asc" });
    if (status !== "all") retry = retry.eq("status", status);
    if (matchingIds) retry = retry.in("id", matchingIds);
    if (year) {
      const range = getDateRange(year, month || undefined);
      if (range) retry = retry.gte("updated_at", range.start).lt("updated_at", range.end);
    }
    const { data: retryData } = await retry.range(safeFrom, safeFrom + PAGE_SIZE - 1);
    rows = (retryData ?? []) as unknown as ArticleRow[];
  }

  // For year filter options, get distinct years from posts (lightweight query).
  const { data: dateRows } = await supabase
    .from("posts")
    .select("updated_at")
    .order("updated_at", { ascending: false })
    .limit(1000);
  const availableYears = Array.from(
    new Set(
      ((dateRows ?? []) as Array<{ updated_at: string }>)
        .map((r) => new Date(r.updated_at).getUTCFullYear())
        .filter((y) => Number.isFinite(y))
    )
  ).sort((a, b) => b - a);

  return (
    <ArticlesAdmin
      locale={locale}
      rows={rows}
      total={total}
      page={page}
      pageSize={PAGE_SIZE}
      filters={{ status, q, year: year || undefined, month: month || undefined, sort }}
      availableYears={availableYears}
    />
  );
}
