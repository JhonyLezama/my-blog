import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/server";
import { isLocale, type Locale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { buildPostQuery } from "@/lib/posts";
import { publicVisibilityQuery } from "@/lib/posts-visibility";
import { NewsletterFormSection } from "@/components/newsletter-form-section";
import { FeaturedPostCard } from "@/components/featured-post-card";
import { VerseOfDayCard } from "@/components/verse-of-day-card";
import { resolveVerseOfTheDay } from "@/lib/verses";
import { PostsFilter } from "@/components/posts-filter";
import { EditorialGreeting } from "@/components/editorial-greeting";
import { PopularPosts } from "@/components/popular-posts";
import { ContinueReadingSection } from "@/components/continue-reading-section";
import { SavedPostsSection } from "@/components/saved-posts-section";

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
  featured: boolean;
  likes_count: number;
  audio_path: string | null;
  categories: { slug: string; name_es: string; name_en: string; icon: string | null } | null;
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const supabase = await createClient();

  const q = buildPostQuery({ locale, limit: 24 });
  const visibility = publicVisibilityQuery();
  const { data: posts } = await supabase
    .from("post_translations")
    .select(
      `id, title, slug, excerpt, content_html, reading_minutes, audio_path,
       posts!inner(id, featured, published_at, cover_path, likes_count, audio_path,
         categories(slug, name_es, name_en, icon))`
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
    reading_minutes: number;
    audio_path?: string | null;
    posts: {
      featured: boolean;
      published_at: string | null;
      cover_path: string | null;
      likes_count?: number;
      audio_path?: string | null;
      categories: { slug: string; name_es: string; name_en: string; icon: string | null } | null;
    };
  }>).map((p) => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    content_html: p.content_html ?? "",
    reading_minutes: p.reading_minutes ?? 1,
    published_at: p.posts?.published_at ?? null,
    cover_path: p.posts?.cover_path ?? null,
    featured: Boolean(p.posts?.featured),
    likes_count: p.posts?.likes_count ?? 0,
    audio_path: p.audio_path ?? p.posts?.audio_path ?? null,
    categories: p.posts?.categories ?? null,
  }));

  const verse = await resolveVerseOfTheDay(supabase, locale as "es" | "en").catch(() => null);

  return (
    <HomeContent
      locale={locale}
      posts={rows}
      verse={verse}
    />
  );
}

function HomeContent({
  locale,
  posts,
  verse,
}: {
  locale: Locale;
  posts: PostRow[];
  verse: Awaited<ReturnType<typeof resolveVerseOfTheDay>> | null;
}) {
  const t = useTranslations("home");

  const featuredPost = posts.find((p) => p.featured) || posts[0];
  const otherPosts = posts.filter((p) => p.id !== featuredPost?.id);

  const popularPosts = [...otherPosts]
    .sort((a, b) => (b.likes_count ?? 0) - (a.likes_count ?? 0))
    .slice(0, 3);

  return (
    <section className="space-y-12">
      {/* Encabezado editorial con Saludo contextual y Fecha */}
      <div className="space-y-3">
        <EditorialGreeting locale={locale} />
        <h1 className="font-display text-[length:clamp(1.875rem,8.2vw,2.625rem)] leading-[1.15] tracking-tight text-balance wrap-break-word sm:text-5xl sm:leading-tight md:text-6xl">
          {t("title")}
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-muted sm:text-lg">{t("subtitle")}</p>
      </div>

      {/* Historial local "Continúa donde lo dejaste" */}
      <ContinueReadingSection locale={locale} />

      {/* Favoritos locales "Mis guardados" */}
      <SavedPostsSection locale={locale} />

      {/* 1. Artículo Destacado principal */}
      {featuredPost && (
        <FeaturedPostCard
          post={{
            id: featuredPost.id,
            title: featuredPost.title,
            slug: featuredPost.slug,
            excerpt: featuredPost.excerpt,
            readingMinutes: featuredPost.reading_minutes,
            publishedAt: featuredPost.published_at,
            coverPath: featuredPost.cover_path,
            contentHtml: featuredPost.content_html,
            categoryName:
              locale === "en"
                ? (featuredPost.categories?.name_en ?? null)
                : (featuredPost.categories?.name_es ?? null),
            categoryIcon: featuredPost.categories?.icon ?? null,
            hasAudio: Boolean(featuredPost.audio_path),
          }}
          locale={locale}
        />
      )}

      {/* 2. Versículo / Reflexión del día */}
      {verse && <VerseOfDayCard verse={verse} locale={locale} />}

      {/* 2.5 Lecturas imprescindibles / Más leídas */}
      {popularPosts.length > 0 && (
        <PopularPosts
          locale={locale}
          posts={popularPosts.map((p) => ({
            id: p.id,
            title: p.title,
            slug: p.slug,
            excerpt: p.excerpt,
            readingMinutes: p.reading_minutes,
            publishedAt: p.published_at,
            categoryName:
              locale === "en"
                ? (p.categories?.name_en ?? null)
                : (p.categories?.name_es ?? null),
            categoryIcon: p.categories?.icon ?? null,
          }))}
        />
      )}

      {/* 3. Posts con filtro de categoría + buscador */}
      {otherPosts.length > 0 && (
        <PostsFilter
          posts={otherPosts}
          locale={locale}
          baseUrl={process.env.NEXT_PUBLIC_SUPABASE_URL}
        />
      )}

      {posts.length === 0 && (
        <p className="mt-4 font-ui text-sm text-muted">{t("empty")}</p>
      )}

      {/* Formulario de newsletter al pie de la portada */}
      <NewsletterFormSection locale={locale} source="home" />
    </section>
  );
}
