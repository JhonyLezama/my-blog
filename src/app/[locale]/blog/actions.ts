"use server";

import { createClient } from "@/lib/supabase/server";
import { isLocale, type Locale } from "@/lib/i18n";
import { publicVisibilityQuery } from "@/lib/posts-visibility";

export interface BlogListPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content_html: string | null;
  reading_minutes: number;
  published_at: string | null;
  cover_path: string | null;
  categories: { slug: string; name_es: string; name_en: string; icon: string | null } | null;
}

export interface FetchPublishedPostsInput {
  locale: string;
  offset: number;
  limit: number;
  categorySlug?: string;
  query?: string;
}

export type FetchPublishedPostsResult =
  | { ok: true; items: BlogListPost[]; hasMore: boolean }
  | { ok: false; error: string };

const MAX_LIMIT = 24;

function sanitizeSearch(value: string): string {
  return value.replace(/[,%()]/g, " ").trim().slice(0, 80);
}

export async function fetchPublishedPosts(
  input: FetchPublishedPostsInput
): Promise<FetchPublishedPostsResult> {
  try {
    if (!isLocale(input.locale)) return { ok: false, error: "invalidLocale" };
    const locale: Locale = input.locale;
    const limit = Math.min(Math.max(1, input.limit || 12), MAX_LIMIT);
    const offset = Math.max(0, input.offset || 0);
    const categorySlug = input.categorySlug?.trim() || "";
    const search = sanitizeSearch(input.query ?? "");

    const supabase = await createClient();
    const visibility = publicVisibilityQuery();

    const categorySelect = categorySlug
      ? "categories!inner(slug, name_es, name_en, icon)"
      : "categories(slug, name_es, name_en, icon)";

    let q = supabase
      .from("post_translations")
      .select(
        `id, title, slug, excerpt, content_html, reading_minutes,
         posts!inner(id, published_at, cover_path,
           ${categorySelect})`
      )
      .eq("locale", locale)
      .eq("is_published", true)
      .in("posts.status", visibility.statuses)
      .lte("posts.published_at", visibility.until)
      .order(visibility.orderBy, { ascending: false })
      .range(offset, offset + limit - 1);

    if (categorySlug) {
      q = q.eq("posts.categories.slug", categorySlug);
    }

    if (search) {
      const pattern = `%${search}%`;
      q = q.or(`title.ilike.${pattern},excerpt.ilike.${pattern}`);
    }

    const { data, error } = await q;
    if (error) return { ok: false, error: "loadFailed" };

    const rows = ((data ?? []) as unknown as Array<{
      id: string;
      title: string;
      slug: string;
      excerpt: string | null;
      content_html: string | null;
      reading_minutes: number;
      posts: {
        published_at: string | null;
        cover_path: string | null;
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
      categories: p.posts?.categories ?? null,
    }));

    return {
      ok: true,
      items: rows,
      hasMore: rows.length === limit,
    };
  } catch {
    return { ok: false, error: "loadFailed" };
  }
}
