"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import {
  deleteArticle,
  setArticleVisibility,
  translateExistingArticleAction,
} from "@/app/[locale]/admin/articles/actions";

export interface ArticleRow {
  id: string;
  status: "draft" | "scheduled" | "published" | "archived" | string;
  updated_at: string;
  published_at?: string | null;
  scheduled_for?: string | null;
  post_translations: Array<{
    locale: string;
    title: string;
    slug: string;
    is_published: boolean;
  }>;
}

interface ArticlesAdminProps {
  locale: string;
  rows: ArticleRow[];
  total: number;
  page: number;
  pageSize: number;
  filters: {
    status: "all" | "published" | "draft" | "scheduled" | "archived";
    q: string;
    year?: number;
    month?: number;
    sort: "asc" | "desc";
  };
  availableYears?: number[];
}

const STATUS_FILTERS = ["all", "published", "draft", "scheduled", "archived"] as const;
const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

export function ArticlesAdmin({
  locale,
  rows,
  total,
  page,
  pageSize,
  filters,
  availableYears = [],
}: ArticlesAdminProps) {
  const t = useTranslations("adminArticles");
  const tNav = useTranslations("nav");
  const tBreadcrumbs = useTranslations("breadcrumbs");
  const router = useRouter();
  const pathname = usePathname();

  const [searchQuery, setSearchQuery] = useState(filters.q);
  const [showFilters, setShowFilters] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [translatingId, setTranslatingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [articleToDelete, setArticleToDelete] = useState<ArticleRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setSearchQuery(filters.q);
  }, [filters.q]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const monthLabels = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(locale, { month: "long" });
    return new Map(
      MONTHS.map((month) => [month, formatter.format(new Date(Date.UTC(2026, month - 1, 1)))])
    );
  }, [locale]);

  function pushFilters(next: {
    status?: string;
    q?: string;
    year?: string;
    month?: string;
    sort?: string;
    page?: number;
  }) {
    const params = new URLSearchParams();
    const status = next.status ?? filters.status;
    const q = (next.q ?? filters.q).trim();
    const year = next.year ?? (filters.year ? String(filters.year) : "");
    const month = next.month ?? (filters.month ? String(filters.month) : "");
    const sort = next.sort ?? filters.sort;
    const nextPage = next.page ?? 1;

    if (status && status !== "all") params.set("status", status);
    if (q) params.set("q", q);
    if (year) params.set("year", year);
    if (month && year) params.set("month", month);
    if (sort && sort !== "desc") params.set("sort", sort);
    if (nextPage > 1) params.set("page", String(nextPage));

    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  useEffect(() => {
    const handle = setTimeout(() => {
      if (searchQuery.trim() !== filters.q) {
        pushFilters({ q: searchQuery, page: 1 });
      }
    }, 400);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery]);

  const handleDelete = (article: ArticleRow) => {
    setError(null);
    setNotice(null);
    setArticleToDelete(article);
  };

  const handleVisibilityToggle = (row: ArticleRow) => {
    setError(null);
    setNotice(null);
    const isPublic = row.status === "published" || row.status === "scheduled";
    const visible = !isPublic;
    setTogglingId(row.id);

    startTransition(async () => {
      const result = await setArticleVisibility({ id: row.id, visible });
      setTogglingId(null);
      if (!result.ok) {
        setError(result.error ?? t("visibilityError"));
      } else {
        router.refresh();
      }
    });
  };

  const handleTranslate = (
    postId: string,
    sourceLocale: "es" | "en",
    targetLocale: "es" | "en"
  ) => {
    setError(null);
    setNotice(null);
    setTranslatingId(postId);

    startTransition(async () => {
      const result = await translateExistingArticleAction({
        postId,
        sourceLocale,
        targetLocale,
      });
      setTranslatingId(null);
      if (!result.ok) {
        setError(result.error);
      } else {
        setNotice(t("translateBatchSuccess"));
        router.refresh();
      }
    });
  };

  const confirmDelete = () => {
    if (!articleToDelete) return;
    const targetId = articleToDelete.id;
    setDeletingId(targetId);

    startTransition(async () => {
      const result = await deleteArticle(targetId);
      setDeletingId(null);
      if (!result.ok) {
        setError(result.error ?? t("deleteError"));
      } else {
        setArticleToDelete(null);
        router.refresh();
      }
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "published":
        return "bg-olive/15 text-olive border-olive/30";
      case "scheduled":
        return "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30";
      case "archived":
        return "bg-terracotta/15 text-terracotta border-terracotta/30";
      case "draft":
      default:
        return "bg-muted/15 text-muted border-line";
    }
  };

  return (
    <section className="space-y-6">
      <Breadcrumbs
        ariaLabel={tBreadcrumbs("label")}
        items={[
          { label: tNav("home"), href: "/" },
          { label: tNav("admin"), href: "/admin" },
          { label: t("title") },
        ]}
      />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl">{t("title")}</h1>
        </div>
        <Link
          href="/admin/articles/new"
          className="inline-flex items-center gap-2 rounded-full bg-olive px-5 py-2 font-ui text-sm text-white hover:opacity-90"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="M12 5v14" />
            <path d="M5 12h14" />
          </svg>
          {t("new")}
        </Link>
      </header>

      {error && (
        <div className="rounded-lg border border-terracotta/30 bg-terracotta/10 p-4 font-ui text-sm text-terracotta">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-lg border border-olive/30 bg-olive/10 p-4 font-ui text-sm text-olive">
          {notice}
        </div>
      )}

      {/* Filtros por estado y buscador */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <nav className="flex gap-2 overflow-x-auto font-ui text-xs [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible sm:text-sm">
            {STATUS_FILTERS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => pushFilters({ status: item, page: 1 })}
                className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 transition-colors ${
                  filters.status === item
                    ? "border-olive bg-olive text-white"
                    : "border-line text-muted hover:border-olive hover:text-olive"
                }`}
              >
                {t(item)}
              </button>
            ))}
          </nav>

          <div className="flex w-full items-center gap-2 lg:w-auto">
            <div className="relative min-w-0 flex-1 lg:w-64 lg:flex-none">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("searchPlaceholder")}
                className="w-full rounded-full border border-line bg-surface px-4 py-1.5 font-ui text-xs outline-none placeholder:text-muted focus:border-olive sm:text-sm"
              />
            </div>

            <button
              type="button"
              onClick={() => pushFilters({ sort: filters.sort === "desc" ? "asc" : "desc", page: 1 })}
              title={filters.sort === "desc" ? t("sortNewest") : t("sortOldest")}
              aria-label={filters.sort === "desc" ? t("sortNewest") : t("sortOldest")}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-muted transition-colors hover:border-olive hover:text-olive"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
                {filters.sort === "desc" ? (
                  <>
                    <path d="m3 16 4 4 4-4" />
                    <path d="M7 20V4" />
                    <path d="M11 4h10" />
                    <path d="M11 8h7" />
                    <path d="M11 12h4" />
                  </>
                ) : (
                  <>
                    <path d="m3 8 4-4 4 4" />
                    <path d="M7 4v16" />
                    <path d="M11 12h10" />
                    <path d="M11 16h7" />
                    <path d="M11 20h4" />
                  </>
                )}
              </svg>
            </button>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              aria-label={t("filters")}
              title={t("filters")}
              aria-expanded={showFilters}
              className={`relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-surface transition-colors hover:border-olive hover:text-olive ${
                showFilters || filters.year || filters.month
                  ? "border-olive text-olive"
                  : "border-line text-muted"
              }`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
                <path d="M4 5h16" />
                <path d="M7 12h10" />
                <path d="M10 19h4" />
              </svg>
              {(filters.year || filters.month) && (
                <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-olive" />
              )}
            </button>
          </div>
        </div>

        <div className="hidden flex-wrap items-center gap-3 font-ui text-xs sm:flex sm:text-sm">
          {showFilters && (
            <>
              <label className="flex items-center gap-2 text-muted">
                <span>{t("year")}</span>
                <select
                  value={filters.year ? String(filters.year) : ""}
                  onChange={(e) =>
                    pushFilters({
                      year: e.target.value,
                      month: e.target.value ? (filters.month ? String(filters.month) : "") : "",
                      page: 1,
                    })
                  }
                  className="rounded-full border border-line bg-surface px-3 py-1.5 text-ink outline-none focus:border-olive"
                >
                  <option value="">{t("allYears")}</option>
                  {availableYears.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-2 text-muted">
                <span>{t("month")}</span>
                <select
                  value={filters.month ? String(filters.month) : ""}
                  onChange={(e) => pushFilters({ month: e.target.value, page: 1 })}
                  disabled={!filters.year}
                  className="rounded-full border border-line bg-surface px-3 py-1.5 text-ink outline-none focus:border-olive disabled:opacity-50"
                >
                  <option value="">{t("allMonths")}</option>
                  {MONTHS.map((month) => (
                    <option key={month} value={month}>
                      {monthLabels.get(month)}
                    </option>
                  ))}
                </select>
              </label>

              {(filters.year || filters.month) && (
                <button
                  type="button"
                  onClick={() => pushFilters({ year: "", month: "", page: 1 })}
                  className="text-olive hover:underline"
                >
                  {t("clearFilters")}
                </button>
              )}
            </>
          )}

          <p className={`text-muted ${showFilters ? "ml-auto" : ""}`}>
            {t("resultsCount", { count: total })}
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 font-ui text-xs text-muted sm:hidden">
          <p>{t("resultsCount", { count: total })}</p>
          {(filters.year || filters.month) && (
            <button
              type="button"
              onClick={() => pushFilters({ year: "", month: "", page: 1 })}
              className="text-olive hover:underline"
            >
              {t("clearFilters")}
            </button>
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-8 text-center">
          <p className="font-ui text-sm text-muted">{total === 0 && !filters.q && filters.status === "all" && !filters.year ? t("empty") : t("noMatches")}</p>
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {rows.map((row) => {
            const hasEs = Boolean(
              row.post_translations?.some(
                (item) => item.locale === "es" && item.title.trim().length > 0
              )
            );
            const hasEn = Boolean(
              row.post_translations?.some(
                (item) => item.locale === "en" && item.title.trim().length > 0
              )
            );
            const translation =
              row.post_translations?.find((item) => item.locale === locale) ??
              row.post_translations?.[0];
            const isRowDeleting = deletingId === row.id && isPending;
            const isRowTranslating = translatingId === row.id && isPending;
            const missingTarget =
              hasEs && !hasEn
                ? { source: "es" as const, target: "en" as const, label: t("translateToEn") }
                : hasEn && !hasEs
                  ? { source: "en" as const, target: "es" as const, label: t("translateFromEn") }
                  : null;

            return (
              <li
                key={row.id}
                className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-lg">{translation?.title || "—"}</p>
                    <span
                      className={`inline-block rounded-full border px-2.5 py-0.5 font-ui text-[11px] font-medium uppercase tracking-wider ${getStatusBadge(
                        row.status
                      )}`}
                    >
                      {t.has(row.status) ? t(row.status) : row.status}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 font-ui text-[10px] font-medium uppercase tracking-wider text-muted">
                      <span className={hasEs ? "text-olive" : "opacity-40"}>ES</span>
                      <span>·</span>
                      <span className={hasEn ? "text-olive" : "text-terracotta"}>
                        {hasEn ? "EN" : t("translatePendingBadge")}
                      </span>
                    </span>
                  </div>
                  <p className="font-ui text-xs text-muted">
                    {t("updated")}{" "}
                    {new Date(row.updated_at).toLocaleDateString(locale, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                    {row.scheduled_for && row.status === "scheduled" && (
                      <span>
                        {" "}
                        · {t("scheduleDate")}:{" "}
                        {new Date(row.scheduled_for).toLocaleDateString(locale)}
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {(() => {
                    const isRowToggling = togglingId === row.id && isPending;
                    const isVisible = row.status === "published" || row.status === "scheduled";
                    return (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isVisible}
                        aria-label={isVisible ? t("hideFromPublication") : t("showInPublication")}
                        title={isVisible ? t("hideFromPublication") : t("showInPublication")}
                        disabled={isRowToggling || isRowDeleting}
                        onClick={() => handleVisibilityToggle(row)}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors disabled:opacity-50 ${
                          isVisible ? "border-olive bg-olive" : "border-line bg-muted/20"
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                            isVisible ? "translate-x-6" : "translate-x-1"
                          } ${isRowToggling ? "opacity-70" : ""}`}
                        />
                      </button>
                    );
                  })()}
                  {missingTarget && (
                    <button
                      type="button"
                      disabled={isRowTranslating || isRowDeleting}
                      onClick={() =>
                        handleTranslate(row.id, missingTarget.source, missingTarget.target)
                      }
                      className="inline-flex h-8 items-center gap-1.5 rounded-full border border-olive/40 bg-olive/10 px-3 font-ui text-xs font-medium text-olive transition-colors hover:bg-olive hover:text-white disabled:opacity-50 sm:h-9"
                    >
                      <span>{isRowTranslating ? t("translating") : missingTarget.label}</span>
                    </button>
                  )}

                  <Link
                    href={`/admin/articles/${row.id}`}
                    title={t("edit")}
                    aria-label={t("edit")}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-olive transition-colors hover:border-olive hover:bg-olive/10 sm:h-9 sm:w-9"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-4 w-4"
                      aria-hidden="true"
                    >
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                  </Link>

                  <button
                    type="button"
                    disabled={isRowDeleting}
                    onClick={() => handleDelete(row)}
                    title={isRowDeleting ? t("deleting") : t("delete")}
                    aria-label={isRowDeleting ? t("deleting") : t("delete")}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-terracotta transition-colors hover:border-terracotta hover:bg-terracotta/10 disabled:opacity-50 sm:h-9 sm:w-9"
                  >
                    {isRowDeleting ? (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      >
                        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                      </svg>
                    ) : (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-4 w-4"
                        aria-hidden="true"
                      >
                        <path d="M3 6h18" />
                        <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                        <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                        <line x1="10" x2="10" y1="11" y2="17" />
                        <line x1="14" x2="14" y1="11" y2="17" />
                      </svg>
                    )}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {totalPages > 1 && (
        <nav className="flex flex-wrap items-center justify-between gap-3 font-ui text-sm" aria-label={t("pagination")}>
          <p className="text-muted">
            {t("pageOf", { page, totalPages })}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => pushFilters({ page: Math.max(1, page - 1) })}
              disabled={page <= 1}
              className="rounded-full border border-line px-4 py-1.5 text-muted transition-colors hover:border-olive hover:text-olive disabled:opacity-50"
            >
              {t("previous")}
            </button>
            <button
              type="button"
              onClick={() => pushFilters({ page: Math.min(totalPages, page + 1) })}
              disabled={page >= totalPages}
              className="rounded-full border border-line px-4 py-1.5 text-muted transition-colors hover:border-olive hover:text-olive disabled:opacity-50"
            >
              {t("next")}
            </button>
          </div>
        </nav>
      )}

      {/* Sheet de filtros (móvil) */}
      {showFilters && (
        <div className="fixed inset-x-0 top-0 z-50 h-[100dvh] sm:hidden" role="dialog" aria-modal="true" aria-label={t("filters")}>
          <button
            type="button"
            aria-label={t("close")}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300 ease-out animate-[fade-in_220ms_ease-out]"
            onClick={() => setShowFilters(false)}
          />
          <div className="absolute inset-x-0 -bottom-px max-h-[85dvh] w-full overflow-y-auto overscroll-contain rounded-t-2xl border-t border-line bg-surface p-5 pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))] shadow-xl transition-transform duration-300 ease-out animate-[sheet-up_260ms_cubic-bezier(0.22,1,0.36,1)]">
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-line" />
            <div className="mb-5 flex items-center justify-between gap-4">
              <h2 className="font-display text-xl">{t("filters")}</h2>
              <button
                type="button"
                onClick={() => setShowFilters(false)}
                aria-label={t("close")}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line text-muted hover:border-olive hover:text-olive"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-4 font-ui text-sm">
              <label className="block space-y-1.5">
                <span className="text-muted">{t("year")}</span>
                <select
                  value={filters.year ? String(filters.year) : ""}
                  onChange={(e) =>
                    pushFilters({
                      year: e.target.value,
                      month: e.target.value ? (filters.month ? String(filters.month) : "") : "",
                      page: 1,
                    })
                  }
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-ink outline-none focus:border-olive"
                >
                  <option value="">{t("allYears")}</option>
                  {availableYears.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-muted">{t("month")}</span>
                <select
                  value={filters.month ? String(filters.month) : ""}
                  onChange={(e) => pushFilters({ month: e.target.value, page: 1 })}
                  disabled={!filters.year}
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-ink outline-none focus:border-olive disabled:opacity-50"
                >
                  <option value="">{t("allMonths")}</option>
                  {MONTHS.map((month) => (
                    <option key={month} value={month}>
                      {monthLabels.get(month)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  pushFilters({ year: "", month: "", page: 1 });
                  setShowFilters(false);
                }}
                className="flex-1 rounded-full border border-line px-4 py-2.5 font-ui text-sm text-muted hover:border-olive hover:text-olive"
              >
                {t("clearFilters")}
              </button>
              <button
                type="button"
                onClick={() => setShowFilters(false)}
                className="flex-1 rounded-full bg-olive px-4 py-2.5 font-ui text-sm text-white hover:opacity-90"
              >
                {t("applyFilters")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmación para eliminar */}
      {articleToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md space-y-4 rounded-xl border border-line bg-surface p-6 shadow-xl">
            <h2 className="font-display text-xl text-terracotta">{t("delete")}</h2>
            <p className="font-ui text-sm leading-relaxed text-muted">
              {t("deleteConfirm")}
            </p>
            <div className="rounded-lg border border-line bg-background/50 p-3">
              <p className="font-display text-base font-semibold">
                {articleToDelete.post_translations?.find((item) => item.locale === locale)
                  ?.title ||
                  articleToDelete.post_translations?.[0]?.title ||
                  articleToDelete.id}
              </p>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setArticleToDelete(null)}
                disabled={isPending}
                className="rounded-full border border-line px-4 py-2 font-ui text-sm text-muted hover:border-olive hover:text-ink disabled:opacity-50"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={isPending}
                className="rounded-full bg-terracotta px-5 py-2 font-ui text-sm text-white hover:opacity-90 disabled:opacity-50"
              >
                {isPending ? t("deleting") : t("confirm")}
              </button>
            </div>
          </div>
        </div>
      )}

      <div>
        <Link
          href="/admin"
          className="inline-flex items-center gap-2 font-ui text-sm text-olive hover:underline"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="m12 19-7-7 7-7" />
            <path d="M19 12H5" />
          </svg>
          {t("back")}
        </Link>
      </div>
    </section>
  );
}