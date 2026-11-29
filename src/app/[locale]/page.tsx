import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { isLocale, type Locale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { buildPostQuery } from "@/lib/posts";
import { publicVisibilityQuery } from "@/lib/posts-visibility";
import { NewsletterFormSection } from "@/components/newsletter-form-section";
import { PostCard } from "@/components/post-card";

export const revalidate = 60;

interface PostRow {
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

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const q = buildPostQuery({ locale });
  const visibility = publicVisibilityQuery();
  const { data: posts } = await supabase
    .from("post_translations")
    .select(
      `id, title, slug, excerpt, content_html,
       posts!inner(id, reading_minutes, published_at, cover_path,
         categories(slug, name_es, name_en))`
    )
    .eq("locale", q.locale)
    .eq("is_published", true)
    .in("posts.status", visibility.statuses)
    .lte("posts.published_at", visibility.until)
    .order(visibility.orderBy, { ascending: false })
    .limit(q.limit);

  const rows = ((posts ?? []) as unknown as Array<{
    id: string;
    title: string;
    slug: string;
    excerpt: string | null;
    content_html: string | null;
    posts: {
      reading_minutes: number;
      published_at: string | null;
      cover_path: string | null;
      categories: { slug: string; name_es: string; name_en: string } | null;
    };
  }>).map((p) => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    content_html: p.content_html ?? "",
    reading_minutes: p.posts?.reading_minutes ?? 1,
    published_at: p.posts?.published_at ?? null,
    cover_path: p.posts?.cover_path ?? null,
    categories: p.posts?.categories ?? null,
  }));

  return (
    <HomeContent
      locale={locale}
      isAuthenticated={Boolean(user)}
      email={user?.email}
      posts={rows}
    />
  );
}

function HomeContent({
  locale,
  isAuthenticated,
  email,
  posts,
}: {
  locale: Locale;
  isAuthenticated: boolean;
  email?: string;
  posts: PostRow[];
}) {
  const t = useTranslations("home");
  const tNav = useTranslations("nav");
  const tPost = useTranslations("post");
  const tBrand = useTranslations("brand");

  return (
    <section className="space-y-10">
      <div className="space-y-3">
        <p className="font-ui text-sm uppercase tracking-[0.2em] text-terracotta">
          {t("eyebrow")}
        </p>
        <h1 className="font-display text-5xl leading-tight sm:text-6xl">
          {t("title")}
        </h1>
        <p className="max-w-2xl text-lg leading-relaxed text-muted">{t("subtitle")}</p>
      </div>

      <div className="rounded-xl border border-line bg-surface p-6">
        <h2 className="font-display text-2xl">{tBrand("tagline")}</h2>
        <div className="mt-4">
          {isAuthenticated ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-ui text-sm">{email}</span>
              <Link
                href="/admin"
                className="rounded-full bg-olive px-5 py-2 font-ui text-sm text-white hover:opacity-90"
              >
                {tNav("admin")}
              </Link>
            </div>
          ) : (
            <Link
              href="/auth/signin"
              className="inline-block rounded-full bg-olive px-5 py-2 font-ui text-sm text-white hover:opacity-90"
            >
              {tNav("signIn")}
            </Link>
          )}
        </div>
      </div>

      <NewsletterFormSection locale={locale} source="home" />

      <div>
        <h2 className="font-display text-3xl">{t("latest")}</h2>
        {posts.length === 0 ? (
          <p className="mt-4 font-ui text-sm text-muted">{t("empty")}</p>
        ) : (
          <ul className="mt-6 grid gap-5 sm:grid-cols-2">
            {posts.map((p) => (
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
                }}
                locale={locale}
                baseUrl={process.env.NEXT_PUBLIC_SUPABASE_URL}
                readingTimeLabel={tPost("readingTime", {
                  minutes: p.reading_minutes,
                })}
                LinkComponent={Link}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
