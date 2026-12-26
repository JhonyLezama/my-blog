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
import { SetLocaleAlternates } from "@/components/locale-alternates";
import { PageViewTracker } from "@/components/page-view-tracker";
import { RelatedPosts } from "@/components/related-posts";
import { CommentsSection } from "@/components/comments-section";
import { fetchComments, getCommentViewer } from "@/lib/comments";
import { fetchReactionCounts, fetchViewerReactions } from "@/lib/reactions";
import {
  emptyPostReactionCounts,
  fetchPostReactionCounts,
  fetchViewerPostReactions,
  type PostReactionKind,
} from "@/lib/post-reactions";
import { fetchRelatedPosts } from "@/lib/related-posts";
import { fetchAuthorProfile } from "@/lib/authors";
import { resolveAudioUrl } from "@/lib/media";
import {
  buildArticleOgImageUrl,
  buildPostMetadata,
  computeOgVersion,
  resolveArticleOgImageCandidates,
} from "@/lib/og";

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
      "post_id, title, excerpt, content_html, seo_title, seo_description, og_image_path, slug, posts!inner(status, published_at, updated_at, cover_path)"
    )
    .eq("locale", locale)
    .eq("slug", slug)
    .eq("is_published", true)
    .in("posts.status", visibility.statuses)
    .lte("posts.published_at", visibility.until)
    .maybeSingle();

  if (!data) return {};

  const metaRow = data as unknown as {
    post_id: string;
    title: string;
    excerpt: string | null;
    content_html: string;
    seo_title: string | null;
    seo_description: string | null;
    og_image_path: string | null;
    slug: string;
    posts: {
      status: string;
      published_at: string | null;
      updated_at: string | null;
      cover_path: string | null;
    };
  };

  if (
    !isPubliclyVisible({
      status: metaRow.posts.status,
      publishedAt: metaRow.posts.published_at,
    })
  ) {
    return {};
  }

  const otherLocale = locale === "es" ? "en" : "es";
  const { data: siblingRow } = await supabase
    .from("post_translations")
    .select("slug")
    .eq("post_id", metaRow.post_id)
    .eq("locale", otherLocale)
    .eq("is_published", true)
    .maybeSingle();

  const alternateSlugs = {
    [locale]: metaRow.slug,
    ...(siblingRow?.slug ? { [otherLocale]: siblingRow.slug } : {}),
  } as Partial<Record<"es" | "en", string>>;

  const requestHeaders = await headers();
  const siteOrigin = resolveSiteOrigin({
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
    host: requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host"),
    protocol: requestHeaders.get("x-forwarded-proto"),
  });

  const title = metaRow.seo_title || metaRow.title;
  const candidates = resolveArticleOgImageCandidates({
    baseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    ogImagePath: metaRow.og_image_path,
    coverPath: metaRow.posts.cover_path,
    contentHtml: metaRow.content_html,
  });
  const version = computeOgVersion({
    updatedAt: metaRow.posts.updated_at,
    publishedAt: metaRow.posts.published_at,
    title,
    imageUrl: candidates[0] ?? null,
  });
  const ogImageUrl = buildArticleOgImageUrl({
    siteOrigin,
    locale,
    slug: metaRow.slug,
    version,
  });

  return buildPostMetadata({
    locale,
    slug: metaRow.slug,
    alternateSlugs,
    siteOrigin,
    title,
    description: metaRow.seo_description || metaRow.excerpt || undefined,
    publishedAt: metaRow.posts.published_at,
    ogImageUrl,
  });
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
      `title, excerpt, content_html, seo_title, seo_description, og_image_path, reading_minutes, audio_path, audio_title,
       posts!inner(id, author_id, category_id, status, published_at, updated_at, cover_path, audio_path, audio_title,
         categories(slug, name_es, name_en, icon))`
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
    seo_title: string | null;
    og_image_path: string | null;
    reading_minutes: number;
    audio_path?: string | null;
    audio_title?: string | null;
    posts: {
      id: string;
      author_id: string;
      published_at: string | null;
      updated_at: string | null;
      cover_path: string | null;
      category_id: string | null;
      audio_path?: string | null;
      audio_title?: string | null;
      categories: { slug: string; name_es: string; name_en: string; icon: string | null } | null;
    };
  };

  const otherLocale = locale === "es" ? "en" : "es";
  const { data: siblingTranslation } = await supabase
    .from("post_translations")
    .select("slug")
    .eq("post_id", post.posts.id)
    .eq("locale", otherLocale)
    .eq("is_published", true)
    .maybeSingle();

  const alternateLinks = siblingTranslation?.slug
    ? { [otherLocale]: `/blog/${siblingTranslation.slug}` }
    : {};

  const author = await fetchAuthorProfile(supabase, post.posts.author_id);
  const audioPath = post.audio_path ?? post.posts.audio_path ?? null;
  const audioTitle = post.audio_title ?? post.posts.audio_title ?? null;
  const audioUrl = resolveAudioUrl(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    audioPath
  );

  const minutes = post.reading_minutes || readingMinutes(post.content_html);
  const date = post.posts?.published_at
    ? new Date(post.posts.published_at).toLocaleDateString(locale)
    : "";
  const categoryName =
    locale === "en" ? post.posts?.categories?.name_en : post.posts?.categories?.name_es;
  const categoryIcon = post.posts?.categories?.icon ?? null;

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

  // Las reacciones al artículo también son opcionales: si la migración aún
  // no está aplicada, el artículo se muestra sin la franja de reacciones.
  let postReactionCounts = emptyPostReactionCounts();
  let viewerPostReactions: PostReactionKind[] = [];
  try {
    postReactionCounts = await fetchPostReactionCounts(supabase, post.posts.id);
    viewerPostReactions = await fetchViewerPostReactions(supabase, post.posts.id);
  } catch {
    // Sin reacciones no hay degradación visible del artículo.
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

  const requestHeaders = await headers();
  const siteOrigin = resolveSiteOrigin({
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
    host: requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host"),
    protocol: requestHeaders.get("x-forwarded-proto"),
  });

  const ogCandidates = resolveArticleOgImageCandidates({
    baseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    ogImagePath: post.og_image_path,
    coverPath: post.posts.cover_path,
    contentHtml: post.content_html,
  });
  const ogVersion = computeOgVersion({
    updatedAt: post.posts.updated_at,
    publishedAt: post.posts.published_at,
    title: post.seo_title || post.title,
    imageUrl: ogCandidates[0] ?? null,
  });
  const ogImageUrl = buildArticleOgImageUrl({
    siteOrigin,
    locale,
    slug,
    version: ogVersion,
  });

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt ?? undefined,
    image: ogImageUrl,
    datePublished: post.posts?.published_at ?? undefined,
    inLanguage: locale,
    articleSection: categoryName ?? undefined,
    author: { "@type": "Person", name: author?.name || "Aliento" },
  };

  return (
    <>
      <SetLocaleAlternates alternates={alternateLinks} />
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
        categoryIcon={categoryIcon}
        locale={locale}
        slug={slug}
        author={author}
        audioUrl={audioUrl}
        audioTitle={audioTitle}
        sharePath={`/${locale}/blog/${slug}`}
        shareUrl={`${siteOrigin}/${locale}/blog/${slug}`}
        postId={post.posts.id}
        reactionCounts={postReactionCounts}
        viewerReactions={viewerPostReactions}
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

