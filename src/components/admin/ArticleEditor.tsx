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
import { mediaUrl, audioObjectPath, resolveAudioUrl } from "@/lib/media";
import type { ArticleInput } from "@/lib/admin-validation";
import {
  deleteArticle,
  saveArticle,
  translateArticleDraftAction,
  type SaveMode,
} from "@/app/[locale]/admin/articles/actions";
import { blocksToSafeHtml } from "@/lib/editor/blocks";
import { editorSchema } from "./editor-blocks";
import { ArticleView } from "@/components/ArticleView";
import { Breadcrumbs } from "@/components/breadcrumbs";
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

const MAX_AUDIO_BYTES = 50 * 1024 * 1024;
const AUDIO_EXTENSIONS = new Set(["mp3", "m4a", "wav", "ogg", "aac"]);

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 font-ui text-sm outline-none focus:border-olive";

export function ArticleEditor({ initial }: { initial: EditorInitialData }) {
  const t = useTranslations("adminArticles");
  const tNav = useTranslations("nav");
  const tBreadcrumbs = useTranslations("breadcrumbs");
  const router = useRouter();

  const [activeLocale, setActiveLocale] = useState<EditorLocale>("es");
  const [translations, setTranslations] = useState(initial.translations);
  const [categoryId, setCategoryId] = useState(initial.categoryId ?? "");
  const [featured, setFeatured] = useState(Boolean(initial.featured));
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
  const [audioUploading, setAudioUploading] = useState(false);
  const [audioGenerating, setAudioGenerating] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<"mobile" | "laptop">("laptop");
  const [previewProps, setPreviewProps] = useState<
    ReturnType<typeof buildPreviewProps> | null
  >(null);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [translating, setTranslating] = useState(false);
  const [translateNotice, setTranslateNotice] = useState<string | null>(null);
  const [confirmTranslate, setConfirmTranslate] = useState<{
    sourceLocale: EditorLocale;
    targetLocale: EditorLocale;
  } | null>(null);

  const [activeTab, setActiveTab] = useState<"content" | "seo" | "media">("content");
  const [openMenu, setOpenMenu] = useState<"insert" | "media" | "actions" | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest("[data-dropdown]")) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu]);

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
            audioPath: item.audioPath?.trim() || null,
            audioTitle: item.audioTitle?.trim() || null,
            isPublished:
              mode === "keep"
                ? item.isPublished
                : status === "published" || status === "scheduled",
          };
        }),
      };
    },
    [articleId, categoryId, featured, scheduledFor]
  );

  const commit = useCallback(
    async (
      mode: SaveMode,
      value?: Record<EditorLocale, EditorTranslation>
    ): Promise<string | null> => {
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
        return null;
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
        return null;
      }
      if (mode === "scheduled" && !scheduledFor) {
        setSaveState("error");
        setSaveError(t("scheduleRequired"));
        setFieldErrors({ scheduledFor: t("scheduleRequired") });
        return null;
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
        return null;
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
      return result.id;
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

  const getTranslationPair = (): {
    sourceLocale: EditorLocale;
    targetLocale: EditorLocale;
    label: string;
  } => {
    if (activeLocale === "en") {
      return {
        sourceLocale: "es",
        targetLocale: "en",
        label: t("translateFromEs"),
      };
    }
    if (translations.es.title.trim().length < 3 && translations.en.title.trim().length >= 3) {
      return {
        sourceLocale: "en",
        targetLocale: "es",
        label: t("translateFromEn"),
      };
    }
    return {
      sourceLocale: "es",
      targetLocale: "en",
      label: t("translateToEn"),
    };
  };

  async function executeTranslation(
    sourceLocale: EditorLocale,
    targetLocale: EditorLocale
  ) {
    const snapshot = snapshotWithEditor(translations);
    const sourceItem = snapshot[sourceLocale];
    if (sourceItem.title.trim().length < 3) {
      setSaveState("error");
      setSaveError(t("translateMissingSource", { locale: sourceLocale.toUpperCase() }));
      return;
    }

    setTranslating(true);
    setTranslateNotice(null);
    setSaveError(null);
    setConfirmTranslate(null);

    const result = await translateArticleDraftAction({
      postId: articleId || undefined,
      sourceLocale,
      targetLocale,
      title: sourceItem.title,
      excerpt: sourceItem.excerpt,
      seoTitle: sourceItem.seoTitle,
      seoDescription: sourceItem.seoDescription,
      contentJson: sourceItem.contentJson,
    });

    setTranslating(false);

    if (!result.ok) {
      setSaveState("error");
      setSaveError(result.error);
      return;
    }

    const translated = result.translation;
    const fallbackHtml = blocksToSafeHtml(translated.contentJson);
    let nextHtml = fallbackHtml;

    if (activeLocale === targetLocale) {
      editor.replaceBlocks(editor.document, toBlocks(translated.contentJson));
      nextHtml = editor.blocksToHTMLLossy() || fallbackHtml;
    }

    setTranslations((current) => ({
      ...current,
      [targetLocale]: {
        ...current[targetLocale],
        locale: targetLocale,
        title: translated.title,
        slug: translated.slug,
        excerpt: translated.excerpt,
        seoTitle: translated.seoTitle,
        seoDescription: translated.seoDescription,
        contentJson: translated.contentJson,
        contentHtml: nextHtml,
      },
    }));

    if (activeLocale !== targetLocale) {
      setActiveLocale(targetLocale);
    }

    setSaveState("idle");
    setTranslateNotice(t("translatedSuccess", { locale: targetLocale.toUpperCase() }));
  }

  function handleTranslateClick() {
    const { sourceLocale, targetLocale } = getTranslationPair();
    const snapshot = snapshotWithEditor(translations);
    if (snapshot[sourceLocale].title.trim().length < 3) {
      setSaveState("error");
      setSaveError(t("translateMissingSource", { locale: sourceLocale.toUpperCase() }));
      return;
    }

    if (snapshot[targetLocale].title.trim().length > 0) {
      setConfirmTranslate({ sourceLocale, targetLocale });
      return;
    }

    void executeTranslation(sourceLocale, targetLocale);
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

  async function uploadAudio(file: File) {
    setAudioError(null);
    setAudioNotice(null);
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    const isAudio = file.type.startsWith("audio/") || AUDIO_EXTENSIONS.has(ext);
    if (!isAudio) {
      setAudioError(t("audioUnsupportedFormat"));
      return;
    }
    if (file.size > MAX_AUDIO_BYTES) {
      setAudioError(t("audioTooLarge"));
      return;
    }

    setAudioUploading(true);
    try {
      const supabase = createClient();
      const uuid =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      const path = audioObjectPath(new Date(), uuid, ext || "mp3");
      const { error: uploadError } = await supabase.storage
        .from("media")
        .upload(path, file, {
          contentType: file.type || "audio/mpeg",
          upsert: false,
        });

      if (uploadError) {
        setAudioError(uploadError.message || t("audioUploadError"));
        return;
      }

      const { data } = supabase.storage.from("media").getPublicUrl(path);
      setTranslations((current) => ({
        ...current,
        [activeLocale]: { ...current[activeLocale], audioPath: data.publicUrl },
      }));
    } catch {
      setAudioError(t("audioUploadError"));
    } finally {
      setAudioUploading(false);
    }
  }

  function exportAudioText() {
    setAudioError(null);
    setAudioNotice(null);

    const snapshot = snapshotWithEditor(translations);
    const item = snapshot[activeLocale];
    const html = item.contentHtml || "";
    const plain = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|h1|h2|h3|h4|h5|h6|blockquote|tr)>/gi, "\n")
      .replace(/<li[^>]*>/gi, "- ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/\r/g, "")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n[ \t]+/g, "\n")
      .replace(/[ \t]{2,}/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    const title = item.title.trim();
    const text = (title ? `${title}\n\n${plain}` : plain).trim();
    if (!text) {
      setAudioError(t("audioExportEmpty"));
      return;
    }

    const slug = (item.slug || title || "articulo")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "articulo";

    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug}-${activeLocale}-audio.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setAudioNotice(t("audioExportSuccess", { locale: activeLocale.toUpperCase() }));
  }

  async function generateAudio() {
    setAudioError(null);
    setAudioNotice(null);

    // Guardar primero para que la generación use el contenido más reciente.
    const snapshot = snapshotWithEditor(translations);
    const savedId = (await commit("keep", snapshot)) ?? articleId;
    if (!savedId) {
      setAudioError(t("audioGenerateNeedSave"));
      return;
    }

    setAudioGenerating(true);
    try {
      const response = await fetch("/api/audio/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId: savedId, locale: activeLocale }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        audioPath?: string;
        audioTitle?: string | null;
      };

      if (!response.ok || !payload.ok || !payload.audioPath) {
        setAudioError(payload.error ?? t("audioGenerateError"));
        return;
      }

      setTranslations((current) => ({
        ...current,
        [activeLocale]: {
          ...current[activeLocale],
          audioPath: payload.audioPath ?? null,
          audioTitle:
            current[activeLocale].audioTitle?.trim() ||
            payload.audioTitle ||
            current[activeLocale].title ||
            null,
        },
      }));
      setAudioNotice(t("audioGenerateSuccess", { locale: activeLocale.toUpperCase() }));
    } catch {
      setAudioError(t("audioGenerateError"));
    } finally {
      setAudioGenerating(false);
    }
  }

  function openPreview() {
    const category = initial.categories.find((item) => item.id === categoryId);
    const activeAudio = translations[activeLocale];
    setPreviewProps(
      buildPreviewProps({
        title: activeAudio.title,
        contentHtml: editor.blocksToHTMLLossy(),
        categoryName:
          (activeLocale === "en" ? category?.name_en : category?.name_es) ?? "",
        locale: activeLocale,
        scheduledFor,
        audioUrl: resolveAudioUrl(
          process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
          activeAudio.audioPath ?? null
        ),
        audioTitle: activeAudio.audioTitle?.trim() || null,
      })
    );
    setPreviewOpen(true);
  }

  const active = translations[activeLocale];
  const activeAudioPath = active.audioPath ?? "";
  const resolvedAudioUrl = resolveAudioUrl(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    activeAudioPath
  );
  const hasSeoErrors = Boolean(
    fieldErrors[`${activeLocale}.slug`] ||
      fieldErrors[`${activeLocale}.excerpt`] ||
      fieldErrors[`${activeLocale}.seoTitle`] ||
      fieldErrors[`${activeLocale}.seoDescription`]
  );
  const hasContentErrors = Boolean(
    fieldErrors[`${activeLocale}.title`] || fieldErrors[`${activeLocale}.contentHtml`]
  );

  function FieldError({ name }: { name: string }) {
    const message = fieldErrors[name];
    return message ? (
      <span className="block font-ui text-xs text-terracotta">{message}</span>
    ) : null;
  }

  function ChevronIcon({ open }: { open: boolean }) {
    return (
      <svg
        viewBox="0 0 20 20"
        fill="currentColor"
        className={`h-4 w-4 text-muted transition-transform ${
          open ? "rotate-180" : ""
        }`}
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
          clipRule="evenodd"
        />
      </svg>
    );
  }

  return (
    <section className="space-y-5 sm:space-y-6">
      {/* Cabecera */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Breadcrumbs
            ariaLabel={tBreadcrumbs("label")}
            items={[
              { label: tNav("home"), href: "/" },
              { label: tNav("admin"), href: "/admin" },
              { label: t("title"), href: "/admin/articles" },
              { label: articleId ? t("edit") : t("new") },
            ]}
          />
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl sm:text-3xl">
              {articleId ? t("edit") : t("new")}
            </h1>
            {initial.status && (
              <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 font-ui text-[11px] uppercase tracking-wider text-muted">
                {t.has(initial.status) ? t(initial.status) : initial.status}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 font-ui text-xs">
          {translateNotice && (
            <span className="rounded-full border border-olive/30 bg-olive/10 px-3 py-1 text-olive">
              {translateNotice}
            </span>
          )}
          {saveState === "saving" && (
            <span className="rounded-full border border-line bg-surface px-3 py-1 text-muted">
              {t("saving")}
            </span>
          )}
          {saveState === "saved" && (
            <span className="rounded-full border border-olive/30 bg-olive/10 px-3 py-1 text-olive">
              ✓ {t("saved")}
            </span>
          )}
          {saveState === "error" && (
            <span className="rounded-full border border-terracotta/30 bg-terracotta/10 px-3 py-1 text-terracotta">
              {saveError}
            </span>
          )}
        </div>
      </header>

      {/* Barra superior de pestañas: Idioma + Secciones */}
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-2 sm:flex-row sm:items-center sm:justify-between">
        {/* Tabs de idioma + botón DeepL */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="grid flex-1 grid-cols-2 gap-1 rounded-lg bg-background/60 p-1 sm:inline-flex sm:flex-none"
            role="tablist"
            aria-label="Idioma"
          >
            {(["es", "en"] as const).map((locale) => {
              const isActive = activeLocale === locale;
              const hasTitle = translations[locale].title.trim().length > 0;
              return (
                <button
                  key={locale}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    capture();
                    setActiveLocale(locale);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3.5 py-1.5 font-ui text-xs font-medium transition-colors sm:text-sm ${
                    isActive
                      ? "bg-olive text-white shadow-sm"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  <span>{locale.toUpperCase()}</span>
                  {hasTitle && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isActive ? "bg-white/80" : "bg-olive"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleTranslateClick}
            disabled={translating || saveState === "saving"}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-olive/40 bg-olive/10 px-3 py-1.5 font-ui text-xs font-medium text-olive transition-colors hover:bg-olive hover:text-white disabled:opacity-50 sm:text-sm"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`h-3.5 w-3.5 ${translating ? "animate-spin" : ""}`}
              aria-hidden="true"
            >
              <path d="m5 8 6 6" />
              <path d="m4 14 6-6 2-3" />
              <path d="M2 5h12" />
              <path d="M7 2h1" />
              <path d="m22 22-5-10-5 10" />
              <path d="M14 18h6" />
            </svg>
            <span>{translating ? t("translating") : getTranslationPair().label}</span>
          </button>
        </div>

        {/* Tabs de sección */}
        <div
          className="grid grid-cols-3 gap-1 rounded-lg bg-background/60 p-1 sm:inline-flex"
          role="tablist"
          aria-label="Secciones del editor"
        >
          {(
            [
              { id: "content", label: t("tabContent"), hasError: hasContentErrors },
              { id: "seo", label: t("tabSeo"), hasError: hasSeoErrors },
              { id: "media", label: t("tabMedia"), hasError: false },
            ] as const
          ).map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveTab(tab.id)}
                className={`relative inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 font-ui text-xs font-medium transition-colors sm:px-3.5 sm:text-sm ${
                  isSelected
                    ? "bg-surface text-ink shadow-sm ring-1 ring-line"
                    : "text-muted hover:text-ink"
                }`}
              >
                <span className="truncate">{tab.label}</span>
                {tab.hasError && (
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-terracotta" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: Contenido (Título, Categoría en spans selectivos y Editor) */}
      <div className={activeTab === "content" ? "space-y-5" : "hidden"}>
        <div className="grid gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
          <label className="space-y-1.5">
            <span className="block font-ui text-xs uppercase tracking-widest text-muted">
              {t("titleLabel")} *
            </span>
            <input
              className={`${inputClass} text-base font-medium`}
              value={active.title}
              onChange={(event) => updateTranslation("title", event.target.value)}
            />
            <FieldError name={`${activeLocale}.title`} />
          </label>

          {/* Categoría con spans selectivos */}
          <div className="space-y-2">
            <span className="block font-ui text-xs uppercase tracking-widest text-muted">
              {t("category")} <span className="normal-case">({t("optional")})</span>
            </span>
            <div
              className="flex flex-wrap gap-2"
              role="radiogroup"
              aria-label={t("category")}
            >
              <button
                type="button"
                role="radio"
                aria-checked={categoryId === ""}
                onClick={() => setCategoryId("")}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-ui text-xs transition-colors sm:text-sm ${
                  categoryId === ""
                    ? "border-olive bg-olive text-white shadow-sm"
                    : "border-line bg-background/50 text-muted hover:border-olive hover:text-ink"
                }`}
              >
                <span>{t("none")}</span>
              </button>
              {initial.categories.map((category) => {
                const selected = categoryId === category.id;
                const label =
                  activeLocale === "en" ? category.name_en : category.name_es;
                return (
                  <button
                    key={category.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setCategoryId(selected ? "" : category.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-ui text-xs transition-colors sm:text-sm ${
                      selected
                        ? "border-olive bg-olive text-white shadow-sm"
                        : "border-line bg-background/50 text-muted hover:border-olive hover:text-ink"
                    }`}
                  >
                    {selected && (
                      <svg
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      >
                        <path
                          fillRule="evenodd"
                          d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
                          clipRule="evenodd"
                        />
                      </svg>
                    )}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Editor de bloques */}
        <div className="rounded-xl border border-line bg-surface">
          {/* Toolbar en móvil (menús desplegables en grid) */}
          <div className="grid grid-cols-2 gap-2 border-b border-line p-3 sm:hidden">
            <div className="relative" data-dropdown>
              <button
                type="button"
                aria-expanded={openMenu === "insert"}
                aria-haspopup="menu"
                onClick={() =>
                  setOpenMenu((prev) => (prev === "insert" ? null : "insert"))
                }
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-line bg-background/60 px-3 py-2 font-ui text-xs font-medium text-ink"
              >
                <span>+ {t("insertBlock")}</span>
                <ChevronIcon open={openMenu === "insert"} />
              </button>
              {openMenu === "insert" && (
                <div
                  role="menu"
                  className="absolute left-0 top-full z-20 mt-1.5 w-48 space-y-1 rounded-xl border border-line bg-surface p-1.5 shadow-lg"
                >
                  {(
                    [
                      { type: "verse", label: `+ ${t("addVerse")}` },
                      { type: "health", label: `+ ${t("addHealth")}` },
                      { type: "video", label: `+ ${t("addVideo")}` },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.type}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        addCustomBlock(item.type);
                        setOpenMenu(null);
                      }}
                      className="flex w-full items-center rounded-lg px-3 py-2 text-left font-ui text-xs text-ink hover:bg-olive/10 hover:text-olive"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="relative" data-dropdown>
              <button
                type="button"
                aria-expanded={openMenu === "media"}
                aria-haspopup="menu"
                onClick={() =>
                  setOpenMenu((prev) => (prev === "media" ? null : "media"))
                }
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-line bg-background/60 px-3 py-2 font-ui text-xs font-medium text-ink"
              >
                <span>{t("mediaMenu")}</span>
                <ChevronIcon open={openMenu === "media"} />
              </button>
              {openMenu === "media" && (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-20 mt-1.5 w-48 space-y-1 rounded-xl border border-line bg-surface p-1.5 shadow-lg"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenu(null);
                      void openMedia();
                    }}
                    className="flex w-full items-center rounded-lg px-3 py-2 text-left font-ui text-xs text-ink hover:bg-olive/10 hover:text-olive"
                  >
                    {t("library")}
                  </button>
                  <label className="flex w-full cursor-pointer items-center rounded-lg px-3 py-2 text-left font-ui text-xs text-ink hover:bg-olive/10 hover:text-olive">
                    <span>{uploading ? "…" : t("upload")}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        setOpenMenu(null);
                        if (file) void uploadImage(file);
                      }}
                    />
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Toolbar en escritorio */}
          <div className="hidden flex-wrap items-center gap-2 border-b border-line p-3 sm:flex">
            <button
              type="button"
              onClick={() => addCustomBlock("verse")}
              className="rounded-full border border-line px-3 py-1 font-ui text-xs transition-colors hover:border-olive hover:text-olive"
            >
              + {t("addVerse")}
            </button>
            <button
              type="button"
              onClick={() => addCustomBlock("health")}
              className="rounded-full border border-line px-3 py-1 font-ui text-xs transition-colors hover:border-olive hover:text-olive"
            >
              + {t("addHealth")}
            </button>
            <button
              type="button"
              onClick={() => addCustomBlock("video")}
              className="rounded-full border border-line px-3 py-1 font-ui text-xs transition-colors hover:border-olive hover:text-olive"
            >
              + {t("addVideo")}
            </button>
            <div className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
            <button
              type="button"
              onClick={() => void openMedia()}
              className="rounded-full border border-line px-3 py-1 font-ui text-xs transition-colors hover:border-olive hover:text-olive"
            >
              {t("library")}
            </button>
            <label className="cursor-pointer rounded-full border border-line px-3 py-1 font-ui text-xs transition-colors hover:border-olive hover:text-olive">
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
          <div className="min-h-[320px] p-2 sm:min-h-[380px] sm:p-4 [&_.bn-editor]:min-h-[280px] [&_.bn-editor]:!px-4 sm:[&_.bn-editor]:!px-[54px]">
            <BlockNoteView editor={editor} theme="light" onChange={capture} />
          </div>
          <div className="px-4 pb-3">
            <FieldError name={`${activeLocale}.contentHtml`} />
          </div>
        </div>
      </div>

      {/* TAB 2: SEO y detalles */}
      {activeTab === "seo" && (
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 sm:p-5">
          <label className="space-y-1.5">
            <span className="block font-ui text-xs uppercase tracking-widest text-muted">
              {t("slug")} <span className="normal-case">({t("optional")})</span>
            </span>
            <input
              className={inputClass}
              value={active.slug}
              onChange={(event) => updateTranslation("slug", event.target.value)}
            />
            <FieldError name={`${activeLocale}.slug`} />
          </label>
          <label className="space-y-1.5">
            <span className="block font-ui text-xs uppercase tracking-widest text-muted">
              {t("seoTitle")} <span className="normal-case">({t("optional")})</span>
            </span>
            <input
              className={inputClass}
              value={active.seoTitle}
              onChange={(event) => updateTranslation("seoTitle", event.target.value)}
            />
            <FieldError name={`${activeLocale}.seoTitle`} />
          </label>
          <label className="space-y-1.5 sm:col-span-2">
            <span className="block font-ui text-xs uppercase tracking-widest text-muted">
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
          <label className="space-y-1.5 sm:col-span-2">
            <span className="block font-ui text-xs uppercase tracking-widest text-muted">
              {t("seoDescription")} <span className="normal-case">({t("optional")})</span>
            </span>
            <textarea
              className={inputClass}
              rows={2}
              value={active.seoDescription}
              onChange={(event) =>
                updateTranslation("seoDescription", event.target.value)
              }
            />
            <FieldError name={`${activeLocale}.seoDescription`} />
          </label>
        </div>
      )}

      {/* TAB 3: Audio y portada */}
      {activeTab === "media" && (
        <div className="grid grid-cols-1 gap-4">
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line bg-surface p-4 transition-colors hover:border-olive sm:p-5">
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
              className="h-5 w-5 shrink-0 accent-olive"
            />
          </label>

          <div className="space-y-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <span className="block font-ui text-sm font-medium text-ink">
                  {t("audioSectionTitle")}{" "}
                  <span className="ml-1 rounded-full border border-line bg-background px-2 py-0.5 font-ui text-[10px] uppercase tracking-wider text-muted">
                    {activeLocale.toUpperCase()}
                  </span>
                </span>
                <span className="block font-ui text-xs text-muted">
                  {t("audioSectionHint")}
                </span>
                <span className="mt-1 block font-ui text-[11px] text-muted">
                  {t("audioPerLocaleHint")}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={exportAudioText}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-olive bg-olive px-4 py-2 font-ui text-xs font-medium text-white transition-colors hover:opacity-90 sm:text-sm"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" x2="12" y1="15" y2="3" />
                  </svg>
                  <span>{t("audioExportButton", { locale: activeLocale.toUpperCase() })}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void generateAudio()}
                  disabled={audioGenerating || audioUploading}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-olive bg-olive/10 px-4 py-2 font-ui text-xs font-medium text-olive transition-colors hover:bg-olive hover:text-white disabled:opacity-60 sm:text-sm"
                  title={t("audioGenerateApiHint")}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`h-4 w-4 ${audioGenerating ? "animate-pulse" : ""}`}
                    aria-hidden="true"
                  >
                    <path d="M12 3v18" />
                    <path d="M8 7v10" />
                    <path d="M16 7v10" />
                    <path d="M4 10v4" />
                    <path d="M20 10v4" />
                  </svg>
                  <span>
                    {audioGenerating
                      ? t("audioGenerating")
                      : t("audioGenerateButton", { locale: activeLocale.toUpperCase() })}
                  </span>
                </button>

                <label
                  className={`inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-line bg-surface px-4 py-2 font-ui text-xs font-medium text-ink transition-colors hover:border-olive hover:text-olive sm:text-sm ${
                    audioUploading ? "pointer-events-none opacity-60" : ""
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" x2="12" y1="3" y2="15" />
                  </svg>
                  <span>
                    {audioUploading ? t("audioUploading") : t("audioUploadButton")}
                  </span>
                  <input
                    type="file"
                    accept=".mp3,.m4a,.wav,.ogg,.aac,audio/mpeg,audio/*"
                    disabled={audioUploading}
                    className="hidden"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) void uploadAudio(file);
                    }}
                  />
                </label>
              </div>
            </div>

            {audioError && (
              <p className="rounded-lg border border-terracotta/30 bg-terracotta/10 px-3 py-2 font-ui text-xs text-terracotta">
                {audioError}
              </p>
            )}
            {audioNotice && !audioError && (
              <p className="rounded-lg border border-olive/30 bg-olive/10 px-3 py-2 font-ui text-xs text-olive">
                {audioNotice}
              </p>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1.5">
                <span className="block font-ui text-xs uppercase tracking-widest text-muted">
                  {t("audioTitleLabel")}
                </span>
                <input
                  type="text"
                  placeholder={t("audioTitlePlaceholder")}
                  className={inputClass}
                  value={active.audioTitle ?? ""}
                  onChange={(e) =>
                    setTranslations((current) => ({
                      ...current,
                      [activeLocale]: { ...current[activeLocale], audioTitle: e.target.value },
                    }))
                  }
                />
              </label>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="article-audio-url"
                    className="block font-ui text-xs uppercase tracking-widest text-muted"
                  >
                    {t("audioUrlLabel")}
                  </label>
                  {activeAudioPath.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setAudioError(null);
                        setAudioNotice(null);
                        setTranslations((current) => ({
                          ...current,
                          [activeLocale]: { ...current[activeLocale], audioPath: "" },
                        }));
                      }}
                      className="font-ui text-xs text-muted underline-offset-2 hover:text-terracotta hover:underline"
                    >
                      {t("audioRemove")}
                    </button>
                  )}
                </div>
                <input
                  id="article-audio-url"
                  type="url"
                  placeholder={t("audioUrlPlaceholder")}
                  className={inputClass}
                  value={activeAudioPath}
                  onChange={(e) => {
                    const value = e.target.value;
                    setAudioError(null);
                    setAudioNotice(null);
                    setTranslations((current) => ({
                      ...current,
                      [activeLocale]: { ...current[activeLocale], audioPath: value },
                    }));
                  }}
                />
              </div>
            </div>

            {resolvedAudioUrl && (
              <div className="rounded-lg border border-line bg-background/50 p-3">
                <audio
                  controls
                  preload="metadata"
                  src={resolvedAudioUrl}
                  className="w-full"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tarjeta de publicación y acciones (estática, adaptable en móvil) */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5 lg:grid-cols-[minmax(240px,300px)_1fr] lg:items-end">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="article-schedule-date"
              className="block font-ui text-xs uppercase tracking-widest text-muted"
            >
              {t("scheduleDate")}
            </label>
            {scheduledFor && (
              <button
                type="button"
                onClick={() => setScheduledFor("")}
                className="font-ui text-xs text-muted underline-offset-2 hover:text-terracotta hover:underline"
              >
                {t("clearDate")}
              </button>
            )}
          </div>
          <input
            id="article-schedule-date"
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
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={openPreview}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-line px-4 py-2 font-ui text-xs font-medium transition-colors hover:border-olive sm:text-sm"
          >
            {t("preview")}
          </button>

          <button
            type="button"
            onClick={() => void commit("draft")}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-line px-4 py-2 font-ui text-xs font-medium transition-colors hover:border-olive sm:text-sm"
          >
            {t("save")}
          </button>

          <button
            type="button"
            onClick={() => void commit("scheduled")}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-olive px-4 py-2 font-ui text-xs font-medium text-olive transition-colors hover:bg-olive/10 sm:text-sm"
          >
            {t("schedule")}
          </button>

          <button
            type="button"
            onClick={() => void commit("published")}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-olive px-5 py-2 font-ui text-xs font-medium text-white transition-opacity hover:opacity-90 sm:text-sm"
          >
            {t("publish")}
          </button>

          {/* Menú desplegable para acciones secundarias (Archivar / Eliminar) */}
          <div className="relative col-span-2 sm:col-span-1" data-dropdown>
            <button
              type="button"
              aria-expanded={openMenu === "actions"}
              aria-haspopup="menu"
              onClick={() =>
                setOpenMenu((prev) => (prev === "actions" ? null : "actions"))
              }
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-line px-4 py-2 font-ui text-xs font-medium text-muted transition-colors hover:border-olive hover:text-ink sm:w-auto sm:text-sm"
            >
              <span>{t("moreActions")}</span>
              <ChevronIcon open={openMenu === "actions"} />
            </button>

            {openMenu === "actions" && (
              <div
                role="menu"
                className="absolute bottom-full right-0 z-20 mb-2 w-full min-w-[180px] space-y-1 rounded-xl border border-line bg-surface p-1.5 shadow-lg sm:w-48"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenu(null);
                    void commit("archived");
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left font-ui text-xs text-muted transition-colors hover:bg-background hover:text-ink sm:text-sm"
                >
                  {t("archive")}
                </button>
                {articleId && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenu(null);
                      setConfirmDeleteOpen(true);
                    }}
                    disabled={isDeleting || saveState === "saving"}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left font-ui text-xs text-terracotta transition-colors hover:bg-terracotta/10 disabled:opacity-50 sm:text-sm"
                  >
                    {isDeleting ? t("deleting") : t("delete")}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div>
        <Link
          href="/admin/articles"
          className="inline-flex items-center gap-2 font-ui text-sm text-olive hover:underline"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="m12 19-7-7 7-7" />
            <path d="M19 12H5" />
          </svg>
          {t("backToArticles")}
        </Link>
      </div>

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

      {confirmTranslate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md space-y-4 rounded-xl border border-line bg-surface p-6 shadow-xl">
            <h2 className="font-display text-xl text-ink">
              {t("translateOverwriteTitle")}
            </h2>
            <p className="font-ui text-sm leading-relaxed text-muted">
              {t("translateOverwriteConfirm", {
                locale: confirmTranslate.targetLocale.toUpperCase(),
              })}
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmTranslate(null)}
                disabled={translating}
                className="rounded-full border border-line px-4 py-2 font-ui text-sm text-muted hover:border-olive hover:text-ink disabled:opacity-50"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={() =>
                  void executeTranslation(
                    confirmTranslate.sourceLocale,
                    confirmTranslate.targetLocale
                  )
                }
                disabled={translating}
                className="rounded-full bg-olive px-5 py-2 font-ui text-sm text-white hover:opacity-90 disabled:opacity-50"
              >
                {translating ? t("translating") : t("confirm")}
              </button>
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
