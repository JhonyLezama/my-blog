import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { isLocale } from "@/lib/i18n";
import { readingMinutes } from "@/lib/reading-time";
import { resolveSiteOrigin } from "@/lib/site-url";
import { isPubliclyVisible, publicVisibilityQuery } from "@/lib/posts-visibility";
import { stripEditorPlaceholders } from "@/lib/editor/sanitize";
import { ArticleView } from "@/components/ArticleView";
import { PageViewTracker } from "@/components/page-view-tracker";
import { RelatedPosts } from "@/components/related-posts";
import { CommentsSection } from "@/components/comments-section";
import { fetchComments, getCommentViewer } from "@/lib/comments";
import { fetchReactionCounts, fetchViewerReactions } from "@/lib/reactions";
import { fetchRelatedPosts } from "@/lib/related-posts";
import { fetchAuthorProfile } from "@/lib/authors";
import { resolveAudioUrl } from "@/lib/media";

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
      `title, excerpt, content_html, seo_title, seo_description, reading_minutes,
       posts!inner(id, author_id, category_id, status, published_at, audio_path, audio_title,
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
    reading_minutes: number;
    posts: {
      id: string;
      author_id: string;
      published_at: string | null;
      category_id: string | null;
      audio_path?: string | null;
      audio_title?: string | null;
      categories: { slug: string; name_es: string; name_en: string } | null;
    };
  };

  const author = await fetchAuthorProfile(supabase, post.posts.author_id);
  const audioUrl = resolveAudioUrl(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    post.posts.audio_path
  );

  const minutes = post.reading_minutes || readingMinutes(post.content_html);
  const date = post.posts?.published_at
    ? new Date(post.posts.published_at).toLocaleDateString(locale)
    : "";
  const categoryName =
    locale === "en" ? post.posts?.categories?.name_en : post.posts?.categories?.name_es;

  let relatedPosts: Awaited<ReturnType<typeof fetchRelatedPosts>> = [];
  try {
    relatedPosts = await fetchRelatedPosts(supabase, {
      locale,
      currentPostId: post.posts.id,
      categoryId: post.posts.category_id,
      limit: 3,
    });
  } catch {
    // Si no hay artículos relacionados o falla la consulta, no interrumpe la carga
  }

  let comments: Awaited<ReturnType<typeof fetchComments>> = [];
  let viewer: { id: string; name: string } | null = null;
  let commentsUnavailable = false;
  try {
    comments = await fetchComments(supabase, post.posts.id);
    viewer = await getCommentViewer(supabase);
  } catch {
    commentsUnavailable = true;
  }

  // Las reacciones son opcionales: si la migración 06 aún no está aplicada,
  // el artículo y el hilo siguen funcionando sin ellas.
  let reactionCounts: Record<string, number> = {};
  let viewerReactions: string[] = [];
  try {
    reactionCounts = await fetchReactionCounts(supabase, post.posts.id);
    viewerReactions = await fetchViewerReactions(supabase);
  } catch {
    // Sin reacciones no hay degradación visible del hilo.
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt ?? undefined,
    datePublished: post.posts?.published_at ?? undefined,
    inLanguage: locale,
    articleSection: categoryName ?? undefined,
    author: { "@type": "Person", name: author?.name || "Aliento" },
  };

  const requestHeaders = await headers();
  const siteOrigin = resolveSiteOrigin({
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
    host: requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host"),
    protocol: requestHeaders.get("x-forwarded-proto"),
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PageViewTracker postId={post.posts.id} postSlug={slug} locale={locale} />
      <ArticleView
        title={post.title}
        html={stripEditorPlaceholders(post.content_html)}
        minutes={minutes}
        date={date}
        category={categoryName ?? ""}
        locale={locale}
        author={author}
        audioUrl={audioUrl}
        audioTitle={post.posts?.audio_title}
        sharePath={`/${locale}/blog/${slug}`}
        shareUrl={`${siteOrigin}/${locale}/blog/${slug}`}
      />
      <RelatedPosts posts={relatedPosts} locale={locale} />
      <CommentsSection
        postId={post.posts.id}
        rows={comments}
        viewer={viewer}
        locale={locale}
        reactionCounts={reactionCounts}
        viewerReactions={viewerReactions}
        unavailable={commentsUnavailable}
      />
    </>
  );
}

