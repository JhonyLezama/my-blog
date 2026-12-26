"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/lib/i18n";
import { PostCard } from "@/components/post-card";
import { groupPostsByMonth } from "@/lib/posts-grouping";
import {
  fetchPublishedPosts,
  type BlogListPost,
} from "@/app/[locale]/blog/actions";

interface CategoryOption {
  slug: string;
  name: string;
}

interface AllPostsSectionProps {
  initialItems: BlogListPost[];
  initialHasMore: boolean;
  locale: Locale;
  baseUrl?: string;
  categories: CategoryOption[];
  pageSize: number;
}

export function AllPostsSection({
  initialItems,
  initialHasMore,
  locale,
  baseUrl,
  categories,
  pageSize,
}: AllPostsSectionProps) {
  const t = useTranslations("blog");
  const tHome = useTranslations("home");
  const tPost = useTranslations("post");

  const [items, setItems] = useState<BlogListPost[]>(initialItems);
  const [offset, setOffset] = useState(initialItems.length);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const didMountRef = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 350);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }

    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);

    void (async () => {
      const result = await fetchPublishedPosts({
        locale,
        offset: 0,
        limit: pageSize,
        categorySlug: activeCategory === "all" ? undefined : activeCategory,
        query: debouncedQuery,
      });

      if (requestId !== requestIdRef.current) return;

      if (!result.ok) {
        setError(t("error"));
        setLoading(false);
        return;
      }

      setItems(result.items);
      setOffset(result.items.length);
      setHasMore(result.hasMore);
      setLoading(false);
    })();
  }, [activeCategory, debouncedQuery, locale, pageSize, t]);

  const groups = useMemo(() => groupPostsByMonth(items, locale), [items, locale]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    const requestId = ++requestIdRef.current;
    setLoadingMore(true);
    setError(null);

    const result = await fetchPublishedPosts({
      locale,
      offset,
      limit: pageSize,
      categorySlug: activeCategory === "all" ? undefined : activeCategory,
      query: debouncedQuery,
    });

    if (requestId !== requestIdRef.current) return;

    if (!result.ok) {
      setError(t("error"));
      setLoadingMore(false);
      return;
    }

    setItems((prev) => [...prev, ...result.items]);
    setOffset((prev) => prev + result.items.length);
    setHasMore(result.hasMore);
    setLoadingMore(false);
  };

  const categoryLabel = (slug: string) =>
    slug === "all"
      ? tHome("filterAll")
      : categories.find((c) => c.slug === slug)?.name ?? slug;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <p className="font-ui text-xs font-medium uppercase tracking-[0.18em] text-terracotta">
            {t("eyebrow")}
          </p>
          <h1 className="font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
            {t("allTitle")}
          </h1>
          <p className="max-w-2xl text-sm text-muted sm:text-base">{t("allSubtitle")}</p>
        </div>

        <div className="relative w-full sm:max-w-xs">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
                clipRule="evenodd"
              />
            </svg>
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tHome("searchPlaceholder")}
            className="w-full rounded-full border border-line bg-surface py-2 pl-9 pr-4 font-ui text-sm text-ink placeholder:text-muted focus:border-olive focus:outline-none focus:ring-1 focus:ring-olive"
          />
        </div>
      </div>

      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {["all", ...categories.map((c) => c.slug)].map((slug) => {
            const isActive = activeCategory === slug;
            return (
              <button
                key={slug}
                type="button"
                onClick={() => setActiveCategory(slug)}
                className={[
                  "rounded-full border px-4 py-1.5 font-ui text-xs font-medium transition-colors",
                  isActive
                    ? "border-olive bg-olive text-white"
                    : "border-line bg-surface text-muted hover:border-olive hover:text-ink",
                ].join(" ")}
              >
                {categoryLabel(slug)}
              </button>
            );
          })}
        </div>
      )}

      {error && (
        <p className="rounded-xl border border-terracotta/30 bg-terracotta/5 px-4 py-3 font-ui text-sm text-terracotta">
          {error}
        </p>
      )}

      {loading ? (
        <p className="py-8 text-center font-ui text-sm text-muted">{t("loading")}</p>
      ) : items.length === 0 ? (
        <p className="py-8 text-center font-ui text-sm text-muted">{t("empty")}</p>
      ) : (
        <div className="space-y-10">
          {groups.map((group) => (
            <section key={group.key} className="space-y-4">
              <div className="flex items-center gap-3">
                <h2 className="font-ui text-xs font-semibold uppercase tracking-[0.16em] text-muted sm:text-sm">
                  {group.label}
                </h2>
                <div className="h-px flex-1 bg-line/80" />
              </div>

              <ul className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3">
                {group.items.map((p) => (
                  <PostCard
                    key={p.id}
                    post={{
                      id: p.id,
                      title: p.title,
                      slug: p.slug,
                      excerpt: p.excerpt,
                      readingMinutes: p.reading_minutes,
                      publishedAt: p.published_at,
                      coverPath: p.cover_path,
                      contentHtml: p.content_html,
                      categoryName:
                        locale === "en"
                          ? (p.categories?.name_en ?? null)
                          : (p.categories?.name_es ?? null),
                      categoryIcon: p.categories?.icon ?? null,
                    }}
                    locale={locale}
                    baseUrl={baseUrl}
                    readingTimeLabel={tPost("readingTime", {
                      minutes: p.reading_minutes,
                    })}
                    LinkComponent={Link}
                  />
                ))}
              </ul>
            </section>
          ))}

          {hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => void handleLoadMore()}
                disabled={loadingMore}
                className="rounded-full border border-line bg-surface px-6 py-2 font-ui text-sm font-medium text-ink transition-colors hover:border-olive hover:text-olive disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loadingMore ? t("loading") : t("loadMore")}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
