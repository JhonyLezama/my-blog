import { createClient } from "@/lib/supabase/server";
import { isLocale } from "@/lib/i18n";
import { publicVisibilityQuery } from "@/lib/posts-visibility";

export const revalidate = 60;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: string }> }
) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    return new Response("Not found", { status: 404 });
  }

  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const supabase = await createClient();
  const visibility = publicVisibilityQuery();
  const { data } = await supabase
    .from("post_translations")
    .select("title, slug, excerpt, posts!inner(published_at, status)")
    .eq("locale", locale)
    .eq("is_published", true)
    .in("posts.status", visibility.statuses)
    .lte("posts.published_at", visibility.until)
    .order(visibility.orderBy, { ascending: false });

  const items = (data ?? []) as unknown as Array<{
    title: string;
    slug: string;
    excerpt: string | null;
    posts: { published_at: string | null };
  }>;

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Aliento — ${locale === "es" ? "Fe, salud y vida cotidiana" : "Faith, health and everyday life"}</title>
    <link>${base}/${locale}</link>
    <description>Blog personal de reflexiones y testimonios adventistas.</description>
    <language>${locale}</language>
    ${items
      .map(
        (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${base}/${locale}/blog/${item.slug}</link>
      <guid isPermaLink="true">${base}/${locale}/blog/${item.slug}</guid>
      <pubDate>${item.posts?.published_at ? new Date(item.posts.published_at).toUTCString() : ""}</pubDate>
      <description>${escapeXml(item.excerpt ?? "")}</description>
    </item>`
      )
      .join("\n")}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
