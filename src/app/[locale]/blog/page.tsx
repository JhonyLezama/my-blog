import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isLocale, type Locale } from "@/lib/i18n";
import { publicVisibilityQuery } from "@/lib/posts-visibility";
import { AllPostsSection } from "@/components/all-posts-section";
import type { BlogListPost } from "./actions";

export const revalidate = 60;

const PAGE_SIZE = 12;

interface CategoryRow {
  slug: string;
  name_es: string;
  name_en: string;
  icon: string | null;
}

export default async function BlogIndexPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const supabase = await createClient();
  const visibility = publicVisibilityQuery();

  const [{ data: posts, error: postsError }, { data: categories }] = await Promise.all([
    supabase
      .from("post_translations")
      .select(
        `id, title, slug, excerpt, content_html, reading_minutes,
         posts!inner(id, published_at, cover_path,
           categories(slug, name_es, name_en, icon))`
      )
      .eq("locale", locale)
      .eq("is_published", true)
      .in("posts.status", visibility.statuses)
      .lte("posts.published_at", visibility.until)
      .order(visibility.orderBy, { ascending: false })
      .range(0, PAGE_SIZE - 1),
    supabase
      .from("categories")
      .select("slug, name_es, name_en, icon")
      .order("name_es", { ascending: true }),
  ]);

  const items: BlogListPost[] = postsError
    ? []
    : (((posts ?? []) as unknown as Array<{
        id: string;
        title: string;
        slug: string;
        excerpt: string | null;
        content_html: string | null;
        reading_minutes: number;
        posts: {
          published_at: string | null;
          cover_path: string | null;
          categories: CategoryRow | null;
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
      })));

  const categoryOptions = ((categories ?? []) as CategoryRow[]).map((c) => ({
    slug: c.slug,
    name: (locale as Locale) === "en" ? c.name_en : c.name_es,
  }));

  return (
    <section className="space-y-12">
      <AllPostsSection
        initialItems={items}
        initialHasMore={!postsError && items.length === PAGE_SIZE}
        locale={locale as Locale}
        baseUrl={process.env.NEXT_PUBLIC_SUPABASE_URL}
        categories={categoryOptions}
        pageSize={PAGE_SIZE}
      />
    </section>
  );
}
