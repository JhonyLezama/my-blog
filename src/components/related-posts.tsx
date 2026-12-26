"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/lib/i18n";
import type { RelatedPostItem } from "@/lib/related-posts";
import { formatPostDate, postCardImageUrl } from "@/lib/post-cards";
import { CategoryIcon } from "./category-icon";

interface RelatedPostsProps {
  posts: RelatedPostItem[];
  locale: Locale;
}

export function RelatedPosts({ posts, locale }: RelatedPostsProps) {
  const t = useTranslations("post");

  if (!posts || posts.length === 0) return null;

  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  return (
    <section className="mx-auto mt-14 max-w-3xl border-t border-line pt-10">
      <div className="mb-6 flex items-center justify-between">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          {t("related")}
        </h2>
      </div>

      {/* Móvil: carrusel con deslizamiento táctil horizontal y snap-center. 
          Desktop: grid responsive de 2 a 3 columnas. */}
      <div className="-mx-5 flex gap-4 overflow-x-auto px-5 pb-4 pt-1 snap-x snap-mandatory scrollbar-none sm:mx-0 sm:grid sm:grid-cols-2 md:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0">
        {posts.map((post) => {
          const href = `/blog/${post.slug}`;
          const imageUrl = postCardImageUrl(baseUrl, post.coverPath, post.contentHtml);
          const date = formatPostDate(locale, post.publishedAt);

          return (
            <article
              key={post.id}
              className="group flex w-[78vw] max-w-[280px] shrink-0 snap-center flex-col overflow-hidden rounded-xl border border-line bg-surface transition-all duration-300 hover:shadow-md sm:w-auto sm:max-w-none sm:shrink"
            >
              <Link
                href={href}
                className="relative block aspect-video overflow-hidden bg-olive/5"
                aria-label={post.title}
              >
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={post.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-olive/10 via-terracotta/10 to-transparent text-olive">
                    <svg
                      width="28"
                      height="28"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
                    </svg>
                  </div>
                )}
              </Link>

              <div className="flex flex-1 flex-col justify-between p-4 space-y-2">
                <div className="space-y-1.5">
                  {post.categoryName && (
                    <p className="inline-flex items-center gap-1.5 font-ui text-[11px] font-medium uppercase tracking-wider text-terracotta">
                      <CategoryIcon icon={post.categoryIcon} className="h-3 w-3" />
                      {post.categoryName}
                    </p>
                  )}
                  <h3 className="font-display text-base font-semibold leading-snug text-ink transition-colors group-hover:text-olive line-clamp-2">
                    <Link href={href} className="hover:text-olive">
                      {post.title}
                    </Link>
                  </h3>
                </div>

                <div className="flex items-center justify-between pt-2 text-[11px] font-ui text-muted">
                  <span>{t("readingTime", { minutes: post.readingMinutes })}</span>
                  {date && <span>{date}</span>}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
