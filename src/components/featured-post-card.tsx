"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/lib/i18n";
import { formatPostDate, postCardImageUrl } from "@/lib/post-cards";
import { CategoryIcon } from "./category-icon";

export interface FeaturedPostData {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  readingMinutes: number;
  publishedAt: string | null;
  coverPath: string | null;
  contentHtml: string | null;
  categoryName: string | null;
  categoryIcon?: string | null;
  hasAudio?: boolean;
}

interface FeaturedPostCardProps {
  post: FeaturedPostData;
  locale: Locale;
}

export function FeaturedPostCard({ post, locale }: FeaturedPostCardProps) {
  const tHome = useTranslations("home");
  const tPost = useTranslations("post");
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  const href = `/blog/${post.slug}`;
  const imageUrl = postCardImageUrl(baseUrl, post.coverPath, post.contentHtml);
  const date = formatPostDate(locale, post.publishedAt);

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-terracotta" aria-hidden="true" />
        <h2 className="font-ui text-xs font-semibold uppercase tracking-[0.2em] text-terracotta">
          {tHome("featured")}
        </h2>
      </div>

      <article className="group relative overflow-hidden rounded-2xl border border-line bg-surface transition-all duration-300 hover:border-olive/40 hover:shadow-lg">
        <div className="grid gap-0 md:grid-cols-12 md:items-stretch">
          {/* Imagen destacada */}
          <Link
            href={href}
            className="relative block aspect-[16/10] overflow-hidden bg-olive/5 md:col-span-7 md:aspect-auto md:min-h-[340px]"
            aria-label={post.title}
          >
            {imageUrl ? (
              <img
                src={imageUrl}
                alt={post.title}
                loading="eager"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full min-h-[220px] w-full items-center justify-center bg-gradient-to-br from-olive/15 via-terracotta/10 to-transparent text-olive">
                <svg
                  width="48"
                  height="48"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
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

          {/* Contenido editorial */}
          <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {post.categoryName && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-olive/10 px-3 py-1 font-ui text-xs font-medium uppercase tracking-wider text-olive">
                    <CategoryIcon icon={post.categoryIcon} className="h-3.5 w-3.5" />
                    {post.categoryName}
                  </span>
                )}
                {post.hasAudio && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-1 font-ui text-xs font-medium text-amber-700 dark:text-amber-400">
                    <svg className="h-3 w-3" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
                    </svg>
                    Audio
                  </span>
                )}
              </div>

              <h3 className="font-display text-2xl font-bold leading-snug tracking-tight text-ink transition-colors group-hover:text-olive sm:text-3xl">
                <Link href={href}>{post.title}</Link>
              </h3>

              {post.excerpt && (
                <p className="font-reading text-sm leading-relaxed text-muted line-clamp-3 sm:text-base">
                  {post.excerpt}
                </p>
              )}
            </div>

            <div className="pt-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line/60 pt-4 font-ui text-xs text-muted">
                <div className="flex items-center gap-2">
                  {date && <span>{date}</span>}
                  {date && <span>·</span>}
                  <span>{tPost("readingTime", { minutes: post.readingMinutes })}</span>
                </div>

                <Link
                  href={href}
                  className="inline-flex items-center gap-1 font-medium text-olive transition-all group-hover:translate-x-0.5"
                >
                  {tPost("readArticle")} →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </article>
    </section>
  );
}
