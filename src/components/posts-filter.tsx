"use client";

import { useState, useMemo } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { PostCard } from "@/components/post-card";
import type { Locale } from "@/lib/i18n";

export interface FilterPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content_html: string | null;
  reading_minutes: number;
  published_at: string | null;
  cover_path: string | null;
  featured: boolean;
  categories: { slug: string; name_es: string; name_en: string; icon: string | null } | null;
}

interface PostsFilterProps {
  posts: FilterPost[];
  locale: Locale;
  baseUrl?: string;
}

const INITIAL_VISIBLE = 6;

export function PostsFilter({ posts, locale, baseUrl }: PostsFilterProps) {
  const t = useTranslations("home");
  const tPost = useTranslations("post");

  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [showAll, setShowAll] = useState(false);

  // Extraer categorías únicas de los posts disponibles
  const categories = useMemo(() => {
    const seen = new Set<string>();
    const cats: { slug: string; name: string }[] = [];
    for (const p of posts) {
      if (p.categories && !seen.has(p.categories.slug)) {
        seen.add(p.categories.slug);
        cats.push({
          slug: p.categories.slug,
          name: locale === "en" ? p.categories.name_en : p.categories.name_es,
        });
      }
    }
    return cats;
  }, [posts, locale]);

  // Filtrar posts por categoría y búsqueda
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((p) => {
      const matchCat =
        activeCategory === "all" || p.categories?.slug === activeCategory;
      const matchSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        (p.excerpt ?? "").toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [posts, activeCategory, query]);

  const visiblePosts = showAll ? filtered : filtered.slice(0, INITIAL_VISIBLE);
  const remainingCount = Math.max(0, filtered.length - INITIAL_VISIBLE);

  const categoryLabel = (slug: string) =>
    slug === "all" ? t("filterAll") : categories.find((c) => c.slug === slug)?.name ?? slug;

  return (
    <div className="space-y-6 pt-2">
      {/* Cabecera de sección + controles */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-ink">
          {t("latest")}
        </h2>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          {/* Buscador */}
          <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
            {/* Lupa */}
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
              onChange={(e) => {
                setQuery(e.target.value);
                setShowAll(false);
              }}
              placeholder={t("searchPlaceholder")}
              className="w-full rounded-full border border-line bg-surface py-2 pl-9 pr-4 font-ui text-sm text-ink placeholder:text-muted focus:border-olive focus:outline-none focus:ring-1 focus:ring-olive"
            />
          </div>

          <Link
            href="/blog"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 font-ui text-sm font-medium text-ink transition-colors hover:border-olive hover:text-olive"
          >
            <span>{t("viewAll")}</span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M3 10a.75.75 0 01.75-.75h10.638L10.23 5.29a.75.75 0 111.04-1.08l5.5 5.25a.75.75 0 010 1.08l-5.5 5.25a.75.75 0 11-1.04-1.08l4.158-3.96H3.75A.75.75 0 013 10z"
                clipRule="evenodd"
              />
            </svg>
          </Link>
        </div>
      </div>

      {/* Pills de categorías */}
      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {["all", ...categories.map((c) => c.slug)].map((slug) => {
            const isActive = activeCategory === slug;
            return (
              <button
                key={slug}
                onClick={() => {
                  setActiveCategory(slug);
                  setShowAll(false);
                }}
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

      {/* Grid de posts: 2 columnas en móvil, 3 en desktop */}
      {filtered.length > 0 ? (
        <div className="space-y-6">
          <ul className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3">
            {visiblePosts.map((p) => (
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

          {filtered.length > INITIAL_VISIBLE && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="rounded-full border border-line bg-surface px-6 py-2 font-ui text-sm font-medium text-ink transition-colors hover:border-olive hover:text-olive"
              >
                {showAll
                  ? t("showLessPosts")
                  : t("showMorePosts", { count: remainingCount })}
              </button>
            </div>
          )}
        </div>
      ) : (
        <p className="py-8 text-center font-ui text-sm text-muted">
          {t("searchEmpty")}
        </p>
      )}
    </div>
  );
}
