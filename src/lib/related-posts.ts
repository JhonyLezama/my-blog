import type { SupabaseClient } from "@supabase/supabase-js";
import type { Locale } from "./i18n";
import { publicVisibilityQuery } from "./posts-visibility";

export interface RelatedPostItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  coverPath: string | null;
  contentHtml: string | null;
  readingMinutes: number;
  publishedAt: string | null;
  categoryName: string | null;
  categoryIcon?: string | null;
}

interface FetchRelatedPostsParams {
  locale: Locale;
  currentPostId: string;
  categoryId?: string | null;
  limit?: number;
}

export async function fetchRelatedPosts(
  supabase: SupabaseClient,
  params: FetchRelatedPostsParams
): Promise<RelatedPostItem[]> {
  const { locale, currentPostId, categoryId, limit = 3 } = params;
  const visibility = publicVisibilityQuery();

  const selectFields = `
    title, slug, excerpt, content_html, reading_minutes,
    posts!inner(
      id, category_id, status, published_at, cover_path,
      categories(slug, name_es, name_en, icon)
    )
  `;

  let results: any[] = [];

  // 1. Si el artículo tiene categoría, buscamos otros artículos de la misma categoría
  if (categoryId) {
    const { data: categoryMatches } = await supabase
      .from("post_translations")
      .select(selectFields)
      .eq("locale", locale)
      .eq("is_published", true)
      .eq("posts.category_id", categoryId)
      .neq("posts.id", currentPostId)
      .in("posts.status", visibility.statuses)
      .lte("posts.published_at", visibility.until)
      .order(visibility.orderBy, { ascending: false })
      .limit(limit);

    results = categoryMatches ?? [];
  }

  // 2. Si no hay suficientes en la misma categoría, completamos con los más recientes
  if (results.length < limit) {
    const excludeIds = [
      currentPostId,
      ...results.map((r: any) => r.posts?.id).filter(Boolean),
    ];
    const remaining = limit - results.length;

    let fallbackQuery = supabase
      .from("post_translations")
      .select(selectFields)
      .eq("locale", locale)
      .eq("is_published", true)
      .in("posts.status", visibility.statuses)
      .lte("posts.published_at", visibility.until)
      .order(visibility.orderBy, { ascending: false });

    if (excludeIds.length === 1) {
      fallbackQuery = fallbackQuery.neq("posts.id", excludeIds[0]);
    } else if (excludeIds.length > 1) {
      fallbackQuery = fallbackQuery.not("posts.id", "in", `(${excludeIds.join(",")})`);
    }

    const { data: fallbackMatches } = await fallbackQuery.limit(remaining);
    if (fallbackMatches && fallbackMatches.length > 0) {
      results = [...results, ...fallbackMatches];
    }
  }

  return results.slice(0, limit).map((item: any) => ({
    id: item.posts.id,
    title: item.title,
    slug: item.slug,
    excerpt: item.excerpt,
    coverPath: item.posts?.cover_path ?? null,
    contentHtml: item.content_html ?? null,
    readingMinutes: item.reading_minutes ?? 1,
    publishedAt: item.posts?.published_at ?? null,
    categoryName:
      locale === "en"
        ? (item.posts?.categories?.name_en ?? null)
        : (item.posts?.categories?.name_es ?? null),
    categoryIcon: item.posts?.categories?.icon ?? null,
  }));
}
