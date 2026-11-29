"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { articleInputSchema, type ArticleInput } from "@/lib/admin-validation";
import { sanitizeArticleHtml } from "@/lib/editor/sanitize";
import { readingMinutes } from "@/lib/reading-time";
import { uniqueSlug } from "@/lib/slug";

export type SaveMode = "keep" | "draft" | "published" | "scheduled" | "archived";
export type FieldErrors = Record<string, string>;
export type SaveResult =
  | { ok: true; id: string; slugByLocale: Record<string, string> }
  | { ok: false; error: string; fields: FieldErrors };

/** Convierte los issues de zod en claves `locale.campo` entendibles por el editor. */
function fieldErrorsFromZod(
  issues: Array<{ path: readonly PropertyKey[]; message: string }>,
  input: ArticleInput
): FieldErrors {
  const fields: FieldErrors = {};
  for (const issue of issues) {
    const [root, index, field] = issue.path;
    const locale =
      root === "translations" && typeof index === "number"
        ? input.translations[index]?.locale
        : undefined;
    const key =
      locale && field
        ? `${locale}.${String(field)}`
        : String(root ?? "form");
    fields[key] ??= issue.message;
  }
  return fields;
}

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("No autenticado");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.role !== "admin") throw new Error("No autorizado");

  return { supabase, user };
}

function revalidatePublic() {
  for (const locale of ["es", "en"]) {
    revalidatePath(`/${locale}`);
    revalidatePath(`/${locale}/rss.xml`);
    revalidatePath(`/${locale}/admin/articles`);
  }
  revalidatePath("/sitemap.xml");
}

export async function saveArticle(
  input: ArticleInput,
  mode: SaveMode
): Promise<SaveResult> {
  try {
    const parsed = articleInputSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Datos inválidos",
        fields: fieldErrorsFromZod(parsed.error.issues, input),
      };
    }
    const data = parsed.data;
    const { supabase, user } = await requireAdmin();

    const { data: currentPost } = data.id
      ? await supabase
          .from("posts")
          .select("status, published_at, scheduled_for")
          .eq("id", data.id)
          .maybeSingle()
      : { data: null };

    const { data: currentTranslations } = await supabase
      .from("post_translations")
      .select("locale, slug, is_published, post_id")
      .in("locale", data.translations.map((translation) => translation.locale));

    const existing = (currentTranslations ?? []) as Array<{
      locale: string;
      slug: string;
      is_published: boolean;
      post_id: string;
    }>;

    const slugByLocale: Record<string, string> = {};
    for (const translation of data.translations) {
      const taken = existing
        .filter((row) => row.locale === translation.locale && row.post_id !== data.id)
        .map((row) => row.slug);
      slugByLocale[translation.locale] = uniqueSlug(translation.slug, taken);
    }

    const effectiveMode: SaveMode =
      mode === "keep" ? ((currentPost?.status as SaveMode) ?? "draft") : mode;
    const publishedAt =
      effectiveMode === "published"
        ? (currentPost?.published_at ?? new Date().toISOString())
        : effectiveMode === "scheduled"
          ? (data.scheduledFor ?? null)
          : effectiveMode === "keep"
            ? (currentPost?.published_at ??
              (currentPost?.status === "scheduled"
                ? (data.scheduledFor ?? currentPost?.scheduled_for ?? null)
                : null))
            : null;

    const postValues = {
      category_id: data.categoryId ?? null,
      featured: Boolean(data.featured),
      audio_path: data.audioPath ?? null,
      audio_title: data.audioTitle ?? null,
      status: effectiveMode,
      published_at: publishedAt,
      scheduled_for:
        effectiveMode === "scheduled"
          ? (data.scheduledFor ?? null)
          : effectiveMode === "keep" && currentPost?.status === "scheduled"
            ? (data.scheduledFor ?? currentPost?.scheduled_for ?? null)
            : null,
    };

    let postId = data.id;
    if (postId) {
      const { error } = await supabase
        .from("posts")
        .update(postValues)
        .eq("id", postId);
      if (error) return { ok: false, error: error.message, fields: {} };
    } else {
      const { data: inserted, error } = await supabase
        .from("posts")
        .insert({ ...postValues, author_id: user.id })
        .select("id")
        .single();
      if (error || !inserted) {
        return {
          ok: false,
          error: error?.message ?? "No se pudo crear el artículo",
          fields: {},
        };
      }
      postId = inserted.id;
    }

    const rows = data.translations.map((translation) => ({
      post_id: postId!,
      locale: translation.locale,
      title: translation.title,
      slug: slugByLocale[translation.locale],
      excerpt: translation.excerpt ?? null,
      content_json: translation.contentJson ?? {},
      content_html: sanitizeArticleHtml(translation.contentHtml),
      seo_title: translation.seoTitle ?? null,
      seo_description: translation.seoDescription ?? null,
      reading_minutes: readingMinutes(translation.contentHtml),
      is_published:
        effectiveMode === "published" || effectiveMode === "scheduled"
          ? true
          : effectiveMode === "keep"
            ? (existing.find(
                (row) =>
                  row.locale === translation.locale && row.post_id === data.id
              )?.is_published ?? false)
            : false,
    }));

    const { error: translationError } = await supabase
      .from("post_translations")
      .upsert(rows, { onConflict: "post_id,locale" });
    if (translationError)
      return { ok: false, error: translationError.message, fields: {} };

    revalidatePublic();
    return { ok: true, id: postId!, slugByLocale };
  } catch (caught) {
    return {
      ok: false,
      error: caught instanceof Error ? caught.message : "Error inesperado",
      fields: {},
    };
  }
}

export async function deleteArticle(
  id: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    if (!id || typeof id !== "string") {
      return { ok: false, error: "ID de artículo no válido" };
    }
    const { supabase } = await requireAdmin();

    const { error } = await supabase.from("posts").delete().eq("id", id);
    if (error) {
      return { ok: false, error: error.message };
    }

    revalidatePublic();
    return { ok: true };
  } catch (caught) {
    return {
      ok: false,
      error: caught instanceof Error ? caught.message : "Error inesperado",
    };
  }
}

