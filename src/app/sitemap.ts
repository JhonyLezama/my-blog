import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";
import { publicVisibilityQuery } from "@/lib/posts-visibility";

export const revalidate = 60;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const supabase = await createClient();
  const visibility = publicVisibilityQuery();
  const { data } = await supabase
    .from("post_translations")
    .select("locale, slug, posts!inner(published_at, status)")
    .eq("is_published", true)
    .in("posts.status", visibility.statuses)
    .lte("posts.published_at", visibility.until);

  const entries = (data ?? []) as unknown as Array<{
    locale: string;
    slug: string;
    posts: { published_at: string | null };
  }>;

  return [
    { url: `${base}/es`, lastModified: new Date() },
    { url: `${base}/en`, lastModified: new Date() },
    ...entries.map((e) => ({
      url: `${base}/${e.locale}/blog/${e.slug}`,
      lastModified: e.posts?.published_at ? new Date(e.posts.published_at) : new Date(),
    })),
  ];
}
