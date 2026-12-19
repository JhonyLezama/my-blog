import { notFound } from "next/navigation";
import { ArticleEditorClient } from "@/components/admin/ArticleEditorClient";
import {
  emptyTranslations,
  type EditorInitialData,
  type EditorLocale,
  type EditorTranslation,
} from "@/lib/editor-draft";
import { requireAdminPage } from "@/lib/admin";

export const dynamic = "force-dynamic";

interface TranslationRow {
  locale: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content_json: unknown;
  content_html: string | null;
  seo_title: string | null;
  seo_description: string | null;
  is_published: boolean;
  audio_path: string | null;
  audio_title: string | null;
}

function translationFrom(
  locale: EditorLocale,
  row: TranslationRow | undefined
): EditorTranslation {
  if (!row) return emptyTranslations()[locale];
  return {
    locale,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt ?? "",
    contentJson: row.content_json ?? [{ type: "paragraph" }],
    contentHtml: row.content_html ?? "<p></p>",
    seoTitle: row.seo_title ?? "",
    seoDescription: row.seo_description ?? "",
    isPublished: row.is_published,
    audioPath: row.audio_path ?? null,
    audioTitle: row.audio_title ?? null,
  };
}

export default async function EditArticlePage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const supabase = await requireAdminPage(locale);

  const [{ data: post }, { data: translations }, { data: categories }] =
    await Promise.all([
      supabase
        .from("posts")
        .select("id, category_id, featured, status, scheduled_for")
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("post_translations")
        .select(
          "locale, title, slug, excerpt, content_json, content_html, seo_title, seo_description, is_published, audio_path, audio_title"
        )
        .eq("post_id", id),
      supabase.from("categories").select("id, name_es, name_en").order("name_es"),
    ]);

  if (!post) notFound();

  const rows = (translations ?? []) as unknown as TranslationRow[];
  const initial: EditorInitialData = {
    id: post.id,
    status: post.status,
    categoryId: post.category_id ?? null,
    featured: Boolean(post.featured),
    scheduledFor: post.scheduled_for ?? null,
    categories: (categories ?? []) as EditorInitialData["categories"],
    translations: {
      es: translationFrom("es", rows.find((row) => row.locale === "es")),
      en: translationFrom("en", rows.find((row) => row.locale === "en")),
    },
  };

  return <ArticleEditorClient initial={initial} />;
}
