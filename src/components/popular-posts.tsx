import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/lib/i18n";
import { CategoryIcon } from "./category-icon";

export interface PopularPostItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  readingMinutes: number;
  publishedAt: string | null;
  categoryName: string | null;
  categoryIcon?: string | null;
}

interface PopularPostsProps {
  posts: PopularPostItem[];
  locale: Locale;
}

export function PopularPosts({ posts, locale }: PopularPostsProps) {
  const t = useTranslations("home");
  const tPost = useTranslations("post");

  if (!posts || posts.length === 0) return null;

  return (
    <section className="space-y-6 pt-4 border-t border-line">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
          {t("popularTitle")}
        </h2>
        <p className="font-ui text-sm text-muted mt-1">
          {t("popularSubtitle")}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
        {posts.map((post, index) => {
          const rank = String(index + 1).padStart(2, "0");
          const date = post.publishedAt
            ? new Date(post.publishedAt).toLocaleDateString(locale, {
                month: "short",
                day: "numeric",
              })
            : null;

          return (
            <Link
              key={post.id}
              href={`/blog/${post.slug}`}
              className="group flex items-start gap-4 p-4 rounded-2xl border border-line/60 bg-surface/40 hover:bg-surface hover:border-olive/40 hover:shadow-sm transition-all"
            >
              {/* Número de ranking estilizado */}
              <span className="font-display text-3xl sm:text-4xl font-light text-terracotta/40 group-hover:text-terracotta select-none transition-colors">
                {rank}
              </span>

              {/* Contenido */}
              <div className="space-y-1.5 flex-1 min-w-0">
                {post.categoryName && (
                  <p className="inline-flex items-center gap-1.5 font-ui text-[11px] uppercase tracking-wider text-muted font-medium">
                    <CategoryIcon icon={post.categoryIcon} className="h-3 w-3" />
                    {post.categoryName}
                  </p>
                )}
                <h3 className="font-display text-base font-semibold leading-snug text-ink line-clamp-2 group-hover:text-olive transition-colors">
                  {post.title}
                </h3>
                {post.excerpt && (
                  <p className="font-reading text-xs text-ink/70 line-clamp-2 leading-relaxed">
                    {post.excerpt}
                  </p>
                )}
                <div className="flex items-center gap-2 font-ui text-[11px] text-muted pt-1">
                  {date && <span>{date}</span>}
                  {date && <span>•</span>}
                  <span>{tPost("readingTime", { minutes: post.readingMinutes })}</span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
