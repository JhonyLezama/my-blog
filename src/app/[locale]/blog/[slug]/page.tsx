import { useTranslations } from "next-intl";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { isLocale, type Locale } from "@/lib/i18n";
import { readingMinutes } from "@/lib/reading-time";
import { isPubliclyVisible, publicVisibilityQuery } from "@/lib/posts-visibility";
import { stripEditorPlaceholders } from "@/lib/editor/sanitize";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};

  const supabase = await createClient();
  const visibility = publicVisibilityQuery();
  const { data } = await supabase
    .from("post_translations")
    .select(
      "title, excerpt, seo_title, seo_description, slug, posts!inner(status, published_at)"
    )
    .eq("locale", locale)
    .eq("slug", slug)
    .eq("is_published", true)
    .in("posts.status", visibility.statuses)
    .lte("posts.published_at", visibility.until)
    .maybeSingle();

  if (!data) return {};

  return {
    title: data.seo_title || data.title,
    description: data.seo_description || data.excerpt || undefined,
    alternates: {
      canonical: `/${locale}/blog/${data.slug}`,
      languages: { es: `/es/blog/${data.slug}`, en: `/en/blog/${data.slug}` },
    },
    openGraph: {
      type: "article",
      locale: locale === "es" ? "es_ES" : "en_US",
      title: data.seo_title || data.title,
      description: data.seo_description || data.excerpt || undefined,
      url: `/${locale}/blog/${data.slug}`,
    },
  };
}

export default async function PostPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();

  const supabase = await createClient();
  const visibility = publicVisibilityQuery();
  const { data } = await supabase
    .from("post_translations")
    .select(
      `title, excerpt, content_html, seo_title, seo_description,
       posts!inner(status, published_at, reading_minutes,
         categories(slug, name_es, name_en))`
    )
    .eq("locale", locale)
    .eq("slug", slug)
    .eq("is_published", true)
    .in("posts.status", visibility.statuses)
    .lte("posts.published_at", visibility.until)
    .maybeSingle();

  if (!data) notFound();

  const visiblePost = data as unknown as { posts: { status: string; published_at: string | null } };
  if (!isPubliclyVisible({ status: visiblePost.posts.status, publishedAt: visiblePost.posts.published_at })) {
    notFound();
  }

  const post = data as unknown as {
    title: string;
    excerpt: string | null;
    content_html: string;
    posts: {
      published_at: string | null;
      reading_minutes: number;
      categories: { slug: string; name_es: string; name_en: string } | null;
    };
  };

  const minutes = post.posts?.reading_minutes || readingMinutes(post.content_html);
  const date = post.posts?.published_at
    ? new Date(post.posts.published_at).toLocaleDateString(locale)
    : "";
  const categoryName =
    locale === "en" ? post.posts?.categories?.name_en : post.posts?.categories?.name_es;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt ?? undefined,
    datePublished: post.posts?.published_at ?? undefined,
    inLanguage: locale,
    articleSection: categoryName ?? undefined,
    author: { "@type": "Person", name: "Aliento" },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ArticleView
        title={post.title}
        html={post.content_html}
        minutes={minutes}
        date={date}
        category={categoryName ?? ""}
        locale={locale}
      />
    </>
  );
}

function ArticleView({
  title,
  html,
  minutes,
  date,
  category,
  locale,
}: {
  title: string;
  html: string;
  minutes: number;
  date: string;
  category: string;
  locale: Locale;
}) {
  const t = useTranslations("post");

  return (
    <article className="mx-auto max-w-3xl">
      <header className="space-y-3 border-b border-line pb-6">
        <p className="font-ui text-xs uppercase tracking-widest text-terracotta">
          {category}
        </p>
        <h1 className="font-display text-4xl sm:text-5xl">{title}</h1>
        <p className="font-ui text-sm text-muted">
          {date && `${t("published", { date })} · `}
          {t("readingTime", { minutes })}
        </p>
      </header>

      <div
        className="prose prose-lg mt-8 max-w-none font-reading leading-relaxed prose-headings:font-display prose-a:text-olive"
        dangerouslySetInnerHTML={{ __html: stripEditorPlaceholders(html) }}
      />

      <footer className="mt-12 border-t border-line pt-6">
        <Link href={`/${locale}`} className="font-ui text-sm text-olive hover:underline">
          ← {t("back")}
        </Link>
      </footer>
    </article>
  );
}
