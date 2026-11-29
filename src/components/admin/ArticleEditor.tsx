"use client";

import "@blocknote/mantine/style.css";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { BlockNoteView } from "@blocknote/mantine";
import { useCreateBlockNote } from "@blocknote/react";
import type { PartialBlock } from "@blocknote/core";
import { Link, useRouter } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";
import { slugify } from "@/lib/slug";
import { mediaUrl } from "@/lib/media";
import type { ArticleInput } from "@/lib/admin-validation";
import {
  deleteArticle,
  saveArticle,
  type SaveMode,
} from "@/app/[locale]/admin/articles/actions";
import { editorSchema } from "./editor-blocks";
import { ArticleView } from "@/components/ArticleView";
import { buildPreviewProps } from "@/lib/editor/preview";
import type {
  EditorInitialData,
  EditorLocale,
  EditorTranslation,
} from "@/lib/editor-draft";

interface MediaItem {
  id: string;
  path: string;
  alt_text: string | null;
  variants: Record<string, string>;
}

function toBlocks(value: unknown): PartialBlock[] {
  if (Array.isArray(value) && value.length > 0) return value as PartialBlock[];
  return [{ type: "paragraph" }] as PartialBlock[];
}

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 font-ui text-sm outline-none focus:border-olive";

export function ArticleEditor({ initial }: { initial: EditorInitialData }) {
  const t = useTranslations("adminArticles");
  const router = useRouter();

  const [activeLocale, setActiveLocale] = useState<EditorLocale>("es");
  const [translations, setTranslations] = useState(initial.translations);
  const [categoryId, setCategoryId] = useState(initial.categoryId ?? "");
  const [featured, setFeatured] = useState(Boolean(initial.featured));
  const [audioPath, setAudioPath] = useState(initial.audioPath ?? "");
  const [audioTitle, setAudioTitle] = useState(initial.audioTitle ?? "");
  const [scheduledFor, setScheduledFor] = useState(initial.scheduledFor ?? "");
  const [articleId, setArticleId] = useState(initial.id ?? "");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">(
    "idle"
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [mediaOpen, setMediaOpen] = useState(false);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<"mobile" | "laptop">("laptop");
  const [previewProps, setPreviewProps] = useState<
    ReturnType<typeof buildPreviewProps> | null
  >(null);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteArticle = async () => {
    if (!articleId) return;
    setIsDeleting(true);
    setSaveError(null);
    const result = await deleteArticle(articleId);
    if (!result.ok) {
      setSaveError(result.error ?? t("deleteError"));
      setIsDeleting(false);
      setConfirmDeleteOpen(false);
    } else {
      router.push("/admin/articles");
    }
  };

  const editor = useCreateBlockNote({
    schema: editorSchema,
    initialContent: toBlocks(initial.translations.es.contentJson),
  });

  const previousLocale = useRef<EditorLocale>("es");

  // Al cambiar de pestaña, se carga el documento de ese idioma.
  useEffect(() => {
    if (previousLocale.current === activeLocale) return;
    previousLocale.current = activeLocale;
    editor.replaceBlocks(editor.document, toBlocks(translations[activeLocale].contentJson));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLocale]);

  const capture = useCallback(() => {
    const blocks = editor.document as unknown as unknown[];
    setTranslations((current) => ({
      ...current,
      [activeLocale]: {
        ...current[activeLocale],
        contentJson: blocks,
        contentHtml: editor.blocksToHTMLLossy(),
      },
    }));
  }, [editor, activeLocale]);

  const snapshotWithEditor = useCallback(
    (current: Record<EditorLocale, EditorTranslation>) => ({
      ...current,
      [activeLocale]: {
        ...current[activeLocale],
        contentJson: editor.document as unknown as unknown[],
        contentHtml: editor.blocksToHTMLLossy(),
      },
    }),
    [editor, activeLocale]
  );

  const buildInput = useCallback(
    (
      value: Record<EditorLocale, EditorTranslation>,
      status: Exclude<SaveMode, "keep">,
      mode: SaveMode
    ): ArticleInput => {
      const locales: EditorLocale[] = (["es", "en"] as const).filter(
        (locale) => value[locale].title.trim().length >= 3
      );
      return {
        id: articleId || undefined,
        categoryId: categoryId || null,
        featured,
        audioPath: audioPath.trim() || null,
        audioTitle: audioTitle.trim() || null,
        status,
        scheduledFor:
          status === "scheduled" && scheduledFor
            ? new Date(scheduledFor).toISOString()
            : null,
        translations: locales.map((locale) => {
          const item = value[locale];
          return {
            locale,
            title: item.title.trim(),
            slug: slugify(item.slug.trim() || item.title) || "articulo",
            excerpt: item.excerpt.trim() || null,
            contentJson: item.contentJson,
            contentHtml: item.contentHtml || "<p></p>",
            seoTitle: item.seoTitle.trim() || null,
            seoDescription: item.seoDescription.trim() || null,
            readingMinutes: 1,
            isPublished:
              mode === "keep"
                ? item.isPublished
                : status === "published" || status === "scheduled",
          };
        }),
      };
    },
    [articleId, categoryId, featured, audioPath, audioTitle, scheduledFor]
  );

  const commit = useCallback(
    async (mode: SaveMode, value?: Record<EditorLocale, EditorTranslation>) => {
      const snapshot = value ?? snapshotWithEditor(translations);
      setFieldErrors({});
      const locales: EditorLocale[] = ["es", "en"];
      const filled = locales.filter(
        (locale) => snapshot[locale].title.trim().length >= 3
      );
      if (filled.length === 0) {
        const anyText = locales.some((locale) => snapshot[locale].title.trim());
        setSaveState("error");
        setSaveError(t(anyText ? "titleMin" : "titleRequired"));
        setFieldErrors({
          [`${activeLocale}.title`]: t(anyText ? "titleMin" : "titleRequired"),
        });
        return;
      }
      const tooShort = locales.find(
        (locale) =>
          snapshot[locale].title.trim().length > 0 &&
          snapshot[locale].title.trim().length < 3
      );
      if (tooShort) {
        setSaveState("error");
        setSaveError(`${t("titleLabel")} (${tooShort.toUpperCase()}): ${t("titleMin")}`);
        setFieldErrors({ [`${tooShort}.title`]: t("titleMin") });
        return;
      }
      if (mode === "scheduled" && !scheduledFor) {
        setSaveState("error");
        setSaveError(t("scheduleRequired"));
        setFieldErrors({ scheduledFor: t("scheduleRequired") });
        return;
      }
      setSaveState("saving");
      const inputStatus =
        mode === "keep"
          ? ((initial.status || "draft") as Exclude<SaveMode, "keep">)
          : mode;
      const result = await saveArticle(buildInput(snapshot, inputStatus, mode), mode);
      if (!result.ok) {
        setSaveState("error");
        setSaveError(result.error);
        setFieldErrors(result.fields);
        return;
      }
      setArticleId(result.id);
      setTranslations((current) => {
        const es = result.slugByLocale.es ?? current.es.slug;
        const en = result.slugByLocale.en ?? current.en.slug;
        if (es === current.es.slug && en === current.en.slug) return current;
        return {
          ...current,
          es: { ...current.es, slug: es },
          en: { ...current.en, slug: en },
        };
      });
      setSaveState("saved");
      setSaveError(null);
      setFieldErrors({});
      if (mode !== "keep") router.push("/admin/articles");
    },
    [activeLocale, buildInput, router, snapshotWithEditor, t, translations]
  );

  // Autoguardado: 2 s de inactividad, sin cambiar el estado de publicación.
  useEffect(() => {
    const hasTitle = (["es", "en"] as const).some(
      (locale) => translations[locale].title.trim().length >= 3
    );
    if (!hasTitle) return;
    const timer = setTimeout(() => {
      void commit("keep");
    }, 2000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [translations, categoryId, featured, scheduledFor]);

  function updateTranslation(field: keyof EditorTranslation, value: string) {
    setTranslations((current) => ({
      ...current,
      [activeLocale]: { ...current[activeLocale], [field]: value },
    }));
  }

  function addCustomBlock(type: "verse" | "health" | "video") {
    const props =
      type === "verse"
        ? { reference: "", text: "" }
        : type === "health"
          ? { text: "" }
          : { url: "", caption: "" };
    const block = [{ type, props }] as unknown as PartialBlock[];
    try {
      editor.insertBlocks(block, editor.getTextCursorPosition().block, "after");
    } catch {
      editor.insertBlocks(block, editor.document[editor.document.length - 1], "after");
    }
    capture();
  }

  async function loadMedia() {
    const supabase = createClient();
    const { data } = await supabase
      .from("media")
      .select("id, path, alt_text, variants")
      .order("created_at", { ascending: false })
      .limit(40);
    setMediaItems((data ?? []) as unknown as MediaItem[]);
  }

  async function openMedia() {
    setMediaOpen(true);
    setMediaError(null);
    await loadMedia();
  }

  async function uploadImage(file: File) {
    setUploading(true);
    setMediaError(null);
    if (file.type === "image/heic" || file.type === "image/heif") {
      setMediaError(t("unsupportedFormat"));
      setUploading(false);
      return;
    }
    let prepared = file;
    if (file.size > 2 * 1024 * 1024) {
      try {
        const { default: imageCompression } = await import(
          "browser-image-compression"
        );
        prepared = await imageCompression(file, {
          maxSizeMB: 10,
          maxWidthOrHeight: 2500,
          useWebWorker: true,
        });
      } catch {
        // Si el navegador no puede comprimir, el servidor procesa el original.
      }
    }

    const body = new FormData();
    body.append("file", prepared);
    body.append("alt", file.name);
    const response = await fetch("/api/media/upload", { method: "POST", body });
    const payload = (await response.json().catch(() => ({}))) as {
      error?: string;
      path?: string;
    };
    if (!response.ok) {
      setMediaError(payload.error ?? t("saveError"));
    } else {
      await loadMedia();
      if (payload.path) insertImage({ path: payload.path, alt_text: file.name });
    }
    setUploading(false);
  }

  function insertImage(item: Pick<MediaItem, "path" | "alt_text">) {
    const url = mediaUrl(
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
      item.path,
      "800"
    );
    const block = [
      {
        type: "image",
        props: { url, name: item.alt_text ?? "", caption: "", showPreview: true },
      },
    ] as unknown as PartialBlock[];
    editor.insertBlocks(block, editor.document[editor.document.length - 1], "after");
    capture();
    setMediaOpen(false);
  }

  function openPreview() {
    const category = initial.categories.find((item) => item.id === categoryId);
    setPreviewProps(
      buildPreviewProps({
        title: translations[activeLocale].title,
        contentHtml: editor.blocksToHTMLLossy(),
        categoryName:
          (activeLocale === "en" ? category?.name_en : category?.name_es) ?? "",
        locale: activeLocale,
        scheduledFor,
        audioUrl: audioPath.trim() || null,
        audioTitle: audioTitle.trim() || null,
      })
    );
    setPreviewOpen(true);
  }

  const active = translations[activeLocale];

  function FieldError({ name }: { name: string }) {
    const message = fieldErrors[name];
    return message ? (
      <span className="block font-ui text-xs text-terracotta">{message}</span>
    ) : null;
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/admin/articles"
            className="mb-1 inline-flex items-center gap-1 font-ui text-xs text-muted transition-colors hover:text-ink"
          >
            ← {t("back")}
          </Link>
          <h1 className="font-display text-3xl">
            {articleId ? t("edit") : t("new")}
          </h1>
        </div>
        <div className="flex items-center gap-3 font-ui text-xs text-muted">
          {saveState === "saving" && <span>{t("saving")}</span>}
          {saveState === "saved" && <span className="text-olive">{t("saved")}</span>}
          {saveState === "error" && <span className="text-terracotta">{saveError}</span>}
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        {(["es", "en"] as const).map((locale) => (
          <button
            key={locale}
            type="button"
            onClick={() => {
              capture();
              setActiveLocale(locale);
            }}
            className={`rounded-full px-4 py-1.5 font-ui text-sm ${
              activeLocale === locale
                ? "bg-olive text-white"
                : "border border-line bg-surface text-muted"
            }`}
          >
            {locale.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="font-ui text-xs uppercase tracking-widest text-muted">
            {t("titleLabel")} *
          </span>
          <input
            className={inputClass}
            value={active.title}
            onChange={(event) => updateTranslation("title", event.target.value)}
          />
          <FieldError name={`${activeLocale}.title`} />
        </label>
        <label className="space-y-1">
          <span className="font-ui text-xs uppercase tracking-widest text-muted">
            {t("slug")} <span className="normal-case">({t("optional")})</span>
          </span>
          <input
            className={inputClass}
            value={active.slug}
            onChange={(event) => updateTranslation("slug", event.target.value)}
          />
          <FieldError name={`${activeLocale}.slug`} />
        </label>
        <label className="space-y-1">
          <span className="font-ui text-xs uppercase tracking-widest text-muted">
            {t("excerpt")} <span className="normal-case">({t("optional")})</span>
          </span>
          <textarea
            className={inputClass}
            rows={3}
            value={active.excerpt}
            onChange={(event) => updateTranslation("excerpt", event.target.value)}
          />
          <FieldError name={`${activeLocale}.excerpt`} />
        </label>
        <label className="space-y-1">
          <span className="font-ui text-xs uppercase tracking-widest text-muted">
            {t("category")} <span className="normal-case">({t("optional")})</span>
          </span>
          <select
            className={inputClass}
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
          >
            <option value="">{t("none")}</option>
            {initial.categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name_es}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="font-ui text-xs uppercase tracking-widest text-muted">
            {t("seoTitle")} <span className="normal-case">({t("optional")})</span>
          </span>
          <input
            className={inputClass}
            value={active.seoTitle}
            onChange={(event) => updateTranslation("seoTitle", event.target.value)}
          />
          <FieldError name={`${activeLocale}.seoTitle`} />
        </label>
        <label className="space-y-1">
          <span className="font-ui text-xs uppercase tracking-widest text-muted">
            {t("seoDescription")} <span className="normal-case">({t("optional")})</span>
          </span>
          <input
            className={inputClass}
            value={active.seoDescription}
            onChange={(event) => updateTranslation("seoDescription", event.target.value)}
          />
          <FieldError name={`${activeLocale}.seoDescription`} />
        </label>
        <label className="sm:col-span-2 flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-line bg-surface px-4 py-3 transition-colors hover:border-olive">
          <div>
            <span className="block font-ui text-sm font-medium text-ink">
              {t("featured")}
            </span>
            <span className="block font-ui text-xs text-muted">
              {t("featuredHint")}
            </span>
          </div>
          <input
            type="checkbox"
            checked={featured}
            onChange={(event) => setFeatured(event.target.checked)}
            className="h-4 w-4 accent-olive"
          />
        </label>

        {/* Audio del artículo */}
        <div className="sm:col-span-2 space-y-3 rounded-lg border border-line bg-surface p-4">
          <div>
            <span className="block font-ui text-sm font-medium text-ink">
              Audio del artículo / Reflexión (Opcional)
            </span>
            <span className="block font-ui text-xs text-muted">
              Ingresa la URL del archivo de audio (.mp3 o podcast) para incluir un reproductor en el artículo.
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Título del audio (ej. Reflexión en audio)"
              className={inputClass}
              value={audioTitle}
              onChange={(e) => setAudioTitle(e.target.value)}
            />
            <input
              type="url"
              placeholder="URL del audio (https://... .mp3)"
              className={inputClass}
              value={audioPath}
              onChange={(e) => setAudioPath(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-line bg-surface">
        <div className="flex flex-wrap gap-2 border-b border-line p-3">
          <button
            type="button"
            onClick={() => addCustomBlock("verse")}
            className="rounded-full border border-line px-3 py-1 font-ui text-xs hover:border-olive"
          >
            + {t("addVerse")}
          </button>
          <button
            type="button"
            onClick={() => addCustomBlock("health")}
            className="rounded-full border border-line px-3 py-1 font-ui text-xs hover:border-olive"
          >
            + {t("addHealth")}
          </button>
          <button
            type="button"
            onClick={() => addCustomBlock("video")}
            className="rounded-full border border-line px-3 py-1 font-ui text-xs hover:border-olive"
          >
            + {t("addVideo")}
          </button>
          <button
            type="button"
            onClick={() => void openMedia()}
            className="rounded-full border border-line px-3 py-1 font-ui text-xs hover:border-olive"
          >
            {t("library")}
          </button>
          <label className="cursor-pointer rounded-full border border-line px-3 py-1 font-ui text-xs hover:border-olive">
            {uploading ? "…" : t("upload")}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void uploadImage(file);
              }}
            />
          </label>
        </div>
        {mediaError && (
          <p className="px-3 py-2 font-ui text-xs text-terracotta">{mediaError}</p>
        )}
        <div className="min-h-[360px] p-4 [&_.bn-editor]:min-h-[300px]">
          <BlockNoteView editor={editor} theme="light" onChange={capture} />
        </div>
        <div className="px-4 pb-3">
          <FieldError name={`${activeLocale}.contentHtml`} />
        </div>
      </div>

      <div className="sticky bottom-4 z-10 flex flex-wrap items-end justify-between gap-4 rounded-xl border border-line bg-surface/95 p-5 shadow-lg backdrop-blur-sm">
        <label className="space-y-1">
          <span className="block font-ui text-xs uppercase tracking-widest text-muted">
            {t("scheduleDate")}
          </span>
          <input
            type="datetime-local"
            className={inputClass}
            value={
              scheduledFor ? new Date(scheduledFor).toISOString().slice(0, 16) : ""
            }
            onChange={(event) =>
              setScheduledFor(
                event.target.value ? new Date(event.target.value).toISOString() : ""
              )
            }
          />
          <FieldError name="scheduledFor" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openPreview}
            className="rounded-full border border-line px-4 py-2 font-ui text-sm hover:border-olive"
          >
            {t("preview")}
          </button>
          <button
            type="button"
            onClick={() => void commit("draft")}
            className="rounded-full border border-line px-4 py-2 font-ui text-sm hover:border-olive"
          >
            {t("save")}
          </button>
          <button
            type="button"
            onClick={() => void commit("scheduled")}
            className="rounded-full border border-olive px-4 py-2 font-ui text-sm text-olive hover:bg-olive/10"
          >
            {t("schedule")}
          </button>
          <button
            type="button"
            onClick={() => void commit("published")}
            className="rounded-full bg-olive px-4 py-2 font-ui text-sm text-white hover:opacity-90"
          >
            {t("publish")}
          </button>
          <button
            type="button"
            onClick={() => void commit("archived")}
            className="rounded-full border border-line px-4 py-2 font-ui text-sm text-muted hover:border-terracotta"
          >
            {t("archive")}
          </button>
          {articleId && (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              disabled={isDeleting || saveState === "saving"}
              className="rounded-full border border-terracotta/40 px-4 py-2 font-ui text-sm text-terracotta hover:bg-terracotta/10 disabled:opacity-50"
            >
              {isDeleting ? t("deleting") : t("delete")}
            </button>
          )}
        </div>
      </div>

      <Link href="/admin/articles" className="font-ui text-sm text-olive hover:underline">
        ← {t("back")}
      </Link>

      {mediaOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
          <div className="max-h-[85vh] w-full max-w-3xl overflow-auto rounded-xl bg-paper p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl">{t("library")}</h2>
              <button
                type="button"
                onClick={() => setMediaOpen(false)}
                className="font-ui text-sm text-muted hover:text-ink"
              >
                ✕
              </button>
            </div>
            {mediaItems.length === 0 ? (
              <p className="mt-4 font-ui text-sm text-muted">{t("empty")}</p>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {mediaItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => insertImage(item)}
                    className="space-y-1 rounded-lg border border-line bg-surface p-2 text-left"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={mediaUrl(
                        process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
                        item.path,
                        "400"
                      )}
                      alt={item.alt_text ?? ""}
                      className="aspect-video w-full rounded object-cover"
                    />
                    <span className="block truncate font-ui text-xs text-muted">
                      {item.alt_text ?? item.path}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {previewOpen && previewProps && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-ink/60 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={t("preview")}
        >
          <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 rounded-t-xl bg-paper px-4 py-3">
            <h2 className="font-display text-xl">
              {t("preview")} · {activeLocale.toUpperCase()}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={previewDevice === "mobile"}
                onClick={() => setPreviewDevice("mobile")}
                className={`rounded-full border px-3 py-1 font-ui text-xs ${
                  previewDevice === "mobile"
                    ? "border-olive bg-olive/10 text-olive"
                    : "border-line hover:border-olive"
                }`}
              >
                {t("mobile")}
              </button>
              <button
                type="button"
                aria-pressed={previewDevice === "laptop"}
                onClick={() => setPreviewDevice("laptop")}
                className={`rounded-full border px-3 py-1 font-ui text-xs ${
                  previewDevice === "laptop"
                    ? "border-olive bg-olive/10 text-olive"
                    : "border-line hover:border-olive"
                }`}
              >
                {t("laptop")}
              </button>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label={t("close")}
                className="rounded-full border border-line px-3 py-1 font-ui text-xs hover:border-terracotta"
              >
                ✕
              </button>
            </div>
          </div>
          <div className="mx-auto w-full max-w-5xl flex-1 overflow-auto rounded-b-xl bg-paper p-4 sm:p-6">
            <div
              className={`mx-auto transition-all ${
                previewDevice === "mobile"
                  ? "max-w-[390px] rounded-xl border border-line bg-paper p-2"
                  : "max-w-none"
              }`}
            >
              <ArticleView {...previewProps} onBack={() => setPreviewOpen(false)} />
            </div>
          </div>
        </div>
      )}

      {confirmDeleteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md space-y-4 rounded-xl border border-line bg-surface p-6 shadow-xl">
            <h2 className="font-display text-xl text-terracotta">{t("delete")}</h2>
            <p className="font-ui text-sm leading-relaxed text-muted">
              {t("deleteConfirm")}
            </p>
            <div className="rounded-lg border border-line bg-background/50 p-3">
              <p className="font-display text-base font-semibold">
                {translations[activeLocale].title || translations.es.title || "Artículo"}
              </p>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                disabled={isDeleting}
                className="rounded-full border border-line px-4 py-2 font-ui text-sm text-muted hover:border-olive hover:text-ink disabled:opacity-50"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={handleDeleteArticle}
                disabled={isDeleting}
                className="rounded-full bg-terracotta px-5 py-2 font-ui text-sm text-white hover:opacity-90 disabled:opacity-50"
              >
                {isDeleting ? t("deleting") : t("confirm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
