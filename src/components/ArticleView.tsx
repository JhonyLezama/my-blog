"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { Locale } from "@/lib/i18n";
import { stripEditorPlaceholders, wrapTablesForScroll } from "@/lib/editor/sanitize";
import { extractTableOfContents } from "@/lib/toc";
import { recordReadingVisit, saveReadingProgress } from "@/lib/reading-history";
import { AuthorBioCard } from "@/components/author-bio-card";
import { AudioPlayer } from "@/components/audio-player";
import { ShareButtons } from "@/components/share-buttons";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { FavoriteButton } from "@/components/favorite-button";
import { PostReactions } from "@/components/post-reactions";
import { CategoryIcon } from "@/components/category-icon";
import type { PostReactionCounts, PostReactionKind } from "@/lib/post-reactions";
import {
  InlineTableOfContents,
  ReadingGuideOverlay,
} from "@/components/article-reading-guide";

export interface ArticleAuthor {
  name: string;
  avatarUrl?: string | null;
  bio?: string | null;
  title?: string | null;
}

export interface ArticleViewProps {
  title: string;
  html: string;
  minutes: number;
  date: string;
  category: string;
  categoryIcon?: string | null;
  locale: Locale;
  /** Slug público del artículo para registrar el historial local de lectura. */
  slug?: string;
  author?: ArticleAuthor | null;
  audioUrl?: string | null;
  audioTitle?: string | null;
  /** Ruta pública del artículo; si falta (vista previa), no se muestra compartir. */
  sharePath?: string;
  /** URL absoluta del artículo, calculada en el servidor para que funcione sin JS. */
  shareUrl?: string;
  /** Id del artículo para las reacciones; si falta (vista previa), no se muestran. */
  postId?: string;
  reactionCounts?: PostReactionCounts;
  viewerReactions?: PostReactionKind[];
  /** En la vista previa, sustituye el enlace de vuelta por una acción local. */
  onBack?: () => void;
}

export function ArticleView({
  title,
  html,
  minutes,
  date,
  category,
  categoryIcon,
  locale,
  slug,
  author,
  audioUrl,
  audioTitle,
  sharePath,
  shareUrl,
  postId,
  reactionCounts = { amen: 0, helped: 0 },
  viewerReactions = [],
  onBack,
}: ArticleViewProps) {
  const t = useTranslations("post");
  const tNav = useTranslations("nav");
  const tBreadcrumbs = useTranslations("breadcrumbs");
  const authorName = author?.name || "Aliento";
  const contentRef = useRef<HTMLDivElement>(null);
  const lastSavedProgressRef = useRef(0);
  const latestProgressRef = useRef(0);
  const [activeHeadingId, setActiveHeadingId] = useState<string | null>(null);

  useEffect(() => {
    if (onBack || !slug) return;
    lastSavedProgressRef.current = 0;
    latestProgressRef.current = 0;

    recordReadingVisit({
      slug,
      locale,
      title,
      category: category || null,
      readingMinutes: minutes,
    });

    const flushProgress = () => {
      if (latestProgressRef.current > lastSavedProgressRef.current) {
        saveReadingProgress(locale, slug, latestProgressRef.current);
        lastSavedProgressRef.current = latestProgressRef.current;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") flushProgress();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      flushProgress();
    };
  }, [onBack, slug, locale, title, category, minutes]);

  const handleProgressChange = useCallback(
    (nextProgress: number) => {
      if (onBack || !slug) return;
      if (nextProgress > latestProgressRef.current) {
        latestProgressRef.current = nextProgress;
      }
      if (
        nextProgress >= 5 &&
        (nextProgress - lastSavedProgressRef.current >= 5 || nextProgress === 100)
      ) {
        saveReadingProgress(locale, slug, nextProgress);
        lastSavedProgressRef.current = nextProgress;
      }
    },
    [onBack, slug, locale]
  );

  const { html: annotatedHtml, headings } = useMemo(
    () => extractTableOfContents(wrapTablesForScroll(stripEditorPlaceholders(html))),
    [html]
  );

  const handleSelectHeading = useCallback(
    (id: string) => {
      const target = document.getElementById(id);
      if (!target) return;
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      setActiveHeadingId(id);
      if (!onBack && typeof window !== "undefined") {
        window.history.replaceState(null, "", `#${id}`);
      }
    },
    [onBack]
  );

  return (
    <article className="mx-auto max-w-3xl">
      {!onBack && (
        <ReadingGuideOverlay
          headings={headings}
          articleTitle={title}
          contentRef={contentRef}
          activeId={activeHeadingId}
          onActiveIdChange={setActiveHeadingId}
          onSelectHeading={handleSelectHeading}
          onProgressChange={handleProgressChange}
        />
      )}

      {!onBack && (
        <Breadcrumbs
          ariaLabel={tBreadcrumbs("label")}
          items={[
            { label: tNav("home"), href: "/" },
            { label: title },
          ]}
          className="mb-5"
        />
      )}

      <header className="space-y-4 border-b border-line pb-6">
        <p className="inline-flex items-center gap-2 font-ui text-xs uppercase tracking-widest text-terracotta">
          <CategoryIcon icon={categoryIcon} className="h-3.5 w-3.5" />
          {category}
        </p>
        <h1 className="font-display text-4xl sm:text-5xl">{title}</h1>

        {/* Metadatos con autor, avatar, fecha y lectura */}
        <div className="flex flex-wrap items-center gap-3 font-ui text-sm text-muted pt-1">
          {/* Autor */}
          <div className="flex items-center gap-2">
            {author?.avatarUrl ? (
              <img
                src={author.avatarUrl}
                alt={authorName}
                className="h-6 w-6 rounded-full object-cover border border-line"
              />
            ) : (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-olive/15 text-olive text-xs font-bold">
                {authorName.charAt(0).toUpperCase()}
              </span>
            )}
            <span className="font-medium text-ink">{t("by", { author: authorName })}</span>
          </div>

          <span className="text-line select-none">•</span>

          {date && (
            <>
              <span>{t("published", { date })}</span>
              <span className="text-line select-none">•</span>
            </>
          )}

          <span>{t("readingTime", { minutes })}</span>

          {!onBack && slug && (
            <div className="ml-auto">
              <FavoriteButton
                slug={slug}
                locale={locale}
                title={title}
                category={category}
                readingMinutes={minutes}
              />
            </div>
          )}
        </div>
      </header>

      {/* Reproductor de Audio si el artículo cuenta con audio */}
      {audioUrl && (
        <AudioPlayer src={audioUrl} title={audioTitle} />
      )}

      <InlineTableOfContents
        headings={headings}
        activeId={activeHeadingId}
        onSelectHeading={handleSelectHeading}
      />

      <div
        ref={contentRef}
        className="prose prose-lg mt-8 max-w-none font-reading leading-relaxed prose-headings:font-display prose-a:text-olive"
        dangerouslySetInnerHTML={{ __html: annotatedHtml }}
      />

      {sharePath && (
        <ShareButtons title={title} path={sharePath} url={shareUrl} />
      )}

      {postId && !onBack && (
        <PostReactions
          postId={postId}
          counts={reactionCounts}
          viewer={viewerReactions}
          title={t("reactionsTitle")}
          amenLabel={t("reactionAmen")}
          helpedLabel={t("reactionHelped")}
          failedLabel={t("reactionFailed")}
          signInLabel={t("reactionSignIn")}
        />
      )}

      {/* Tarjeta del Autor al pie del artículo */}
      {author && (
        <AuthorBioCard author={author} locale={locale} />
      )}

      <footer className="mt-8 border-t border-line pt-6">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="font-ui text-sm text-olive hover:underline"
          >
            ← {t("back")}
          </button>
        ) : (
          <Link href={`/${locale}`} className="font-ui text-sm text-olive hover:underline">
            ← {t("back")}
          </Link>
        )}
      </footer>
    </article>
  );
}
