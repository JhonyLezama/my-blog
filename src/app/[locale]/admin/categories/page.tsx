import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/admin";
import { isLocale } from "@/lib/i18n";
import { CategoriesAdmin, type CategoryRow } from "@/components/admin/categories-admin";

export const dynamic = "force-dynamic";

export default async function CategoriesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const supabase = await requireAdminPage(locale, "/admin/categories");

  const { data } = await supabase
    .from("categories")
    .select("id, slug, name_es, name_en, icon, posts(count)")
    .order("name_es");

  const rows = ((data ?? []) as Array<{
    id: string;
    slug: string;
    name_es: string;
    name_en: string;
    icon: string | null;
    posts: Array<{ count: number }> | null;
  }>).map((row) => ({
    id: row.id,
    slug: row.slug,
    name_es: row.name_es,
    name_en: row.name_en,
    icon: row.icon ?? "",
    postsCount: row.posts?.[0]?.count ?? 0,
  })) as CategoryRow[];

  return <CategoriesAdmin locale={locale} rows={rows} />;
}
