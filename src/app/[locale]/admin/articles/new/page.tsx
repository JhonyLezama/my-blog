import { ArticleEditorClient } from "@/components/admin/ArticleEditorClient";
import {
  emptyTranslations,
  type EditorInitialData,
} from "@/lib/editor-draft";
import { requireAdminPage } from "@/lib/admin";

export const dynamic = "force-dynamic";

export default async function NewArticlePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const supabase = await requireAdminPage(locale);
  const { data: categories } = await supabase
    .from("categories")
    .select("id, name_es, name_en")
    .order("name_es");

  const initial: EditorInitialData = {
    status: "draft",
    categoryId: null,
    featured: false,
    scheduledFor: null,
    categories: (categories ?? []) as EditorInitialData["categories"],
    translations: emptyTranslations(),
  };

  return <ArticleEditorClient initial={initial} />;
}
