import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/admin";
import { isLocale } from "@/lib/i18n";
import { ArticlesAdmin, type ArticleRow } from "@/components/admin/articles-admin";

export const dynamic = "force-dynamic";

export default async function ArticlesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const supabase = await requireAdminPage(locale, "/admin/articles");
  const { data } = await supabase
    .from("posts")
    .select(
      "id, status, updated_at, published_at, scheduled_for, post_translations(locale, title, slug, is_published)"
    )
    .order("updated_at", { ascending: false });

  const rows = (data ?? []) as unknown as ArticleRow[];

  return <ArticlesAdmin locale={locale} rows={rows} />;
}
