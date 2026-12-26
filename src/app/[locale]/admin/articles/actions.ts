"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { articleInputSchema, type ArticleInput } from "@/lib/admin-validation";
import { blocksToSafeHtml } from "@/lib/editor/blocks";
import { sanitizeArticleHtml } from "@/lib/editor/sanitize";
import { readingMinutes } from "@/lib/reading-time";
import { uniqueSlug } from "@/lib/slug";
import {
  translateArticleDraft,
  type TranslatedArticleDraft,
} from "@/lib/translation/blocknote-translator";
import type { Locale } from "@/lib/i18n";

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
      audio_path: translation.audioPath?.trim() || null,
      audio_title: translation.audioTitle?.trim() || null,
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

export async function setArticleVisibility(input: {
  id: string;
  visible: boolean;
}): Promise<{ ok: boolean; error?: string; status?: "draft" | "published" }> {
  try {
    if (!input.id || typeof input.id !== "string") {
      return { ok: false, error: "ID de artículo no válido" };
    }

    const { supabase } = await requireAdmin();

    const { data: currentPost, error: fetchError } = await supabase
      .from("posts")
      .select("id, status, published_at")
      .eq("id", input.id)
      .maybeSingle();

    if (fetchError) {
      return { ok: false, error: fetchError.message };
    }
    if (!currentPost) {
      return { ok: false, error: "Artículo no encontrado" };
    }

    const nextStatus = input.visible ? "published" : "draft";
    const publishedAt = input.visible
      ? (currentPost.published_at ?? new Date().toISOString())
      : null;

    const { error: postError } = await supabase
      .from("posts")
      .update({
        status: nextStatus,
        published_at: publishedAt,
        scheduled_for: null,
      })
      .eq("id", input.id);

    if (postError) {
      return { ok: false, error: postError.message };
    }

    const { error: translationsError } = await supabase
      .from("post_translations")
      .update({ is_published: input.visible })
      .eq("post_id", input.id);

    if (translationsError) {
      return { ok: false, error: translationsError.message };
    }

    revalidatePublic();
    return { ok: true, status: nextStatus };
  } catch (caught) {
    return {
      ok: false,
      error: caught instanceof Error ? caught.message : "Error inesperado",
    };
  }
}

export type TranslateDraftResult =
  | { ok: true; translation: TranslatedArticleDraft }
  | { ok: false; error: string };

export async function translateArticleDraftAction(input: {
  postId?: string;
  sourceLocale: Locale;
  targetLocale: Locale;
  title: string;
  excerpt?: string;
  seoTitle?: string;
  seoDescription?: string;
  contentJson: unknown;
}): Promise<TranslateDraftResult> {
  try {
    if (input.sourceLocale === input.targetLocale) {
      return { ok: false, error: "El idioma origen y destino deben ser distintos." };
    }
    if (!input.title || input.title.trim().length < 3) {
      return {
        ok: false,
        error: "Escribe primero un título de al menos 3 caracteres antes de traducir.",
      };
    }

    const { supabase } = await requireAdmin();

    const translated = await translateArticleDraft(
      {
        title: input.title,
        excerpt: input.excerpt,
        seoTitle: input.seoTitle,
        seoDescription: input.seoDescription,
        contentJson: input.contentJson,
      },
      {
        sourceLocale: input.sourceLocale,
        targetLocale: input.targetLocale,
      }
    );

    const { data: existingSlugs } = await supabase
      .from("post_translations")
      .select("slug, post_id")
      .eq("locale", input.targetLocale);

    const taken = ((existingSlugs ?? []) as Array<{ slug: string; post_id: string }>)
      .filter((row) => row.post_id !== input.postId)
      .map((row) => row.slug);

    translated.slug = uniqueSlug(translated.slug, taken);

    return { ok: true, translation: translated };
  } catch (caught) {
    return {
      ok: false,
      error: caught instanceof Error ? caught.message : "No se pudo traducir el artículo.",
    };
  }
}

export type TranslateExistingResult =
  | { ok: true; title: string; slug: string; locale: Locale }
  | { ok: false; error: string };

export async function translateExistingArticleAction(input: {
  postId: string;
  sourceLocale?: Locale;
  targetLocale?: Locale;
}): Promise<TranslateExistingResult> {
  try {
    const sourceLocale: Locale = input.sourceLocale ?? "es";
    const targetLocale: Locale = input.targetLocale ?? "en";

    if (!input.postId || typeof input.postId !== "string") {
      return { ok: false, error: "ID de artículo no válido" };
    }
    if (sourceLocale === targetLocale) {
      return { ok: false, error: "El idioma origen y destino deben ser distintos." };
    }

    const { supabase } = await requireAdmin();

    const { data: translations, error: fetchError } = await supabase
      .from("post_translations")
      .select(
        "locale, title, slug, excerpt, content_json, seo_title, seo_description, is_published"
      )
      .eq("post_id", input.postId);

    if (fetchError) {
      return { ok: false, error: fetchError.message };
    }

    const rows = (translations ?? []) as Array<{
      locale: string;
      title: string;
      slug: string;
      excerpt: string | null;
      content_json: unknown;
      seo_title: string | null;
      seo_description: string | null;
      is_published: boolean;
    }>;

    const sourceRow = rows.find((row) => row.locale === sourceLocale);
    if (!sourceRow || sourceRow.title.trim().length < 3) {
      return {
        ok: false,
        error: `No hay contenido suficiente en ${sourceLocale.toUpperCase()} para traducir.`,
      };
    }

    const translated = await translateArticleDraft(
      {
        title: sourceRow.title,
        excerpt: sourceRow.excerpt,
        seoTitle: sourceRow.seo_title,
        seoDescription: sourceRow.seo_description,
        contentJson: sourceRow.content_json,
      },
      { sourceLocale, targetLocale }
    );

    const { data: existingSlugs } = await supabase
      .from("post_translations")
      .select("slug, post_id")
      .eq("locale", targetLocale);

    const taken = ((existingSlugs ?? []) as Array<{ slug: string; post_id: string }>)
      .filter((row) => row.post_id !== input.postId)
      .map((row) => row.slug);

    const slug = uniqueSlug(translated.slug, taken);
    const contentHtml = blocksToSafeHtml(translated.contentJson);
    const minutes = readingMinutes(contentHtml);

    const { error: upsertError } = await supabase
      .from("post_translations")
      .upsert(
        {
          post_id: input.postId,
          locale: targetLocale,
          title: translated.title,
          slug,
          excerpt: translated.excerpt || null,
          content_json: translated.contentJson,
          content_html: contentHtml,
          seo_title: translated.seoTitle || null,
          seo_description: translated.seoDescription || null,
          reading_minutes: minutes,
          is_published: sourceRow.is_published,
        },
        { onConflict: "post_id,locale" }
      );

    if (upsertError) {
      return { ok: false, error: upsertError.message };
    }

    revalidatePublic();
    revalidatePath(`/${targetLocale}/blog/${slug}`);
    return { ok: true, title: translated.title, slug, locale: targetLocale };
  } catch (caught) {
    return {
      ok: false,
      error: caught instanceof Error ? caught.message : "No se pudo traducir el artículo.",
    };
  }
}

