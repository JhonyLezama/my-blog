"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import {
  deleteArticle,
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
}

const STATUS_FILTERS = ["all", "published", "draft", "scheduled", "archived"] as const;

export function ArticlesAdmin({ locale, rows }: ArticlesAdminProps) {
  const t = useTranslations("adminArticles");
  const tNav = useTranslations("nav");
  const tBreadcrumbs = useTranslations("breadcrumbs");
  const router = useRouter();

  const [activeFilter, setActiveFilter] = useState<(typeof STATUS_FILTERS)[number]>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [translatingId, setTranslatingId] = useState<string | null>(null);
  const [articleToDelete, setArticleToDelete] = useState<ArticleRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      if (activeFilter !== "all" && row.status !== activeFilter) {
        return false;
      }
      if (!searchQuery.trim()) return true;

      const query = searchQuery.toLowerCase();
      return row.post_translations?.some(
        (tr) =>
          tr.title.toLowerCase().includes(query) ||
          tr.slug.toLowerCase().includes(query)
      );
    });
  }, [rows, activeFilter, searchQuery]);

  const handleDelete = (article: ArticleRow) => {
    setError(null);
    setNotice(null);
    setArticleToDelete(article);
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
          className="rounded-full bg-olive px-5 py-2 font-ui text-sm text-white hover:opacity-90"
        >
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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <nav className="flex flex-wrap gap-2 font-ui text-xs sm:text-sm">
          {STATUS_FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setActiveFilter(item)}
              className={`rounded-full border px-4 py-1.5 transition-colors ${
                activeFilter === item
                  ? "border-olive bg-olive text-white"
                  : "border-line text-muted hover:border-olive hover:text-olive"
              }`}
            >
              {t(item)}
            </button>
          ))}
        </nav>

        <div className="relative w-full sm:w-64">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="w-full rounded-full border border-line bg-surface px-4 py-1.5 font-ui text-xs outline-none placeholder:text-muted focus:border-olive sm:text-sm"
          />
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="font-ui text-sm text-muted">{t("empty")}</p>
      ) : filteredRows.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-8 text-center">
          <p className="font-ui text-sm text-muted">{t("noMatches")}</p>
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {filteredRows.map((row) => {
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
        <Link href="/admin" className="font-ui text-sm text-olive hover:underline">
          ← {t("back")}
        </Link>
      </div>
    </section>
  );
}
