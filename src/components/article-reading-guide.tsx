"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import {
  computeReadingProgress,
  findActiveHeadingId,
  type TocItem,
} from "@/lib/toc";

export interface InlineTableOfContentsProps {
  headings: TocItem[];
  activeId?: string | null;
  onSelectHeading?: (id: string) => void;
}

/**
 * Índice editorial colapsable dentro del artículo.
 * Aparece antes del cuerpo del texto cuando el artículo tiene al menos 2 secciones.
 */
export function InlineTableOfContents({
  headings,
  activeId = null,
  onSelectHeading,
}: InlineTableOfContentsProps) {
  const t = useTranslations("post");
  const [open, setOpen] = useState(() => headings.length <= 6);

  if (headings.length < 2) return null;

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    if (!onSelectHeading) return;
    e.preventDefault();
    onSelectHeading(id);
  };

  return (
    <aside
      aria-label={t("tocTitle")}
      className="my-7 rounded-xl border border-line bg-surface/80 px-4 py-3.5 sm:px-5 sm:py-4"
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <TocIcon className="h-4 w-4 shrink-0 text-terracotta" />
          <span className="font-ui text-xs font-semibold uppercase tracking-[0.14em] text-ink">
            {t("tocTitle")}
          </span>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-olive/10 px-2 py-0.5 font-ui text-[11px] font-medium text-olive">
            <span className="sm:hidden">{headings.length}</span>
            <span className="hidden sm:inline">{t("tocSections", { count: headings.length })}</span>
          </span>
        </span>
        <ChevronIcon
          className={`h-4 w-4 shrink-0 text-muted transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <nav aria-label={t("tocTitle")} className="mt-3 border-t border-line/70 pt-3">
          <ol className="space-y-1.5 border-l-2 border-line pl-3.5">
            {headings.map((item) => {
              const isActive = activeId === item.id;
              return (
                <li key={item.id} className={item.level === 3 ? "pl-3" : ""}>
                  <a
                    href={`#${item.id}`}
                    onClick={(e) => handleLinkClick(e, item.id)}
                    className={`block py-0.5 font-ui leading-snug transition-colors ${
                      item.level === 3 ? "text-xs sm:text-sm" : "text-sm"
                    } ${
                      isActive
                        ? "font-semibold text-olive"
                        : item.level === 3
                        ? "text-muted hover:text-olive"
                        : "font-medium text-ink/90 hover:text-olive"
                    }`}
                  >
                    {item.text}
                  </a>
                </li>
              );
            })}
          </ol>
        </nav>
      )}
    </aside>
  );
}

export interface ReadingGuideOverlayProps {
  headings: TocItem[];
  articleTitle: string;
  contentRef: RefObject<HTMLDivElement | null>;
  activeId: string | null;
  onActiveIdChange: (id: string | null) => void;
  onSelectHeading: (id: string) => void;
  onProgressChange?: (progress: number) => void;
}

/**
 * Barra superior fija de progreso de lectura + barra flotante con sección activa
 * y cajón táctil de índice pensado especialmente para lectura en móvil.
 */
export function ReadingGuideOverlay({
  headings,
  articleTitle,
  contentRef,
  activeId,
  onActiveIdChange,
  onSelectHeading,
  onProgressChange,
}: ReadingGuideOverlayProps) {
  const t = useTranslations("post");
  const [progress, setProgress] = useState(0);
  const [showStickyNav, setShowStickyNav] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const updateReadingState = useCallback(() => {
    const contentEl = contentRef.current;
    if (!contentEl) return;

    const rect = contentEl.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const nextProgress = computeReadingProgress({
      elementTop: rect.top,
      elementHeight: rect.height,
      viewportHeight,
    });
    setProgress(nextProgress);
    onProgressChange?.(nextProgress);

    // Muestra la barra flotante de sección cuando el lector ya entró al cuerpo
    // del artículo y la oculta al terminar de leer el cuerpo.
    const enteredBody = rect.top <= 96;
    const finishedBody = rect.bottom <= 180;
    setShowStickyNav(headings.length >= 2 && enteredBody && !finishedBody);

    if (headings.length > 0) {
      const positions = headings
        .map((h) => {
          const el = document.getElementById(h.id);
          return el ? { id: h.id, top: el.getBoundingClientRect().top } : null;
        })
        .filter((item): item is { id: string; top: number } => item !== null);

      onActiveIdChange(findActiveHeadingId(positions, 130));
    }
  }, [contentRef, headings, onActiveIdChange, onProgressChange]);

  useEffect(() => {
    let rafId: number | null = null;

    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updateReadingState();
      });
    };

    updateReadingState();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [updateReadingState]);

  useEffect(() => {
    if (!drawerOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [drawerOpen]);

  const activeHeading = headings.find((h) => h.id === activeId) ?? null;

  const handleJump = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    setDrawerOpen(false);
    onSelectHeading(id);
  };

  const handleBackToTop = () => {
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      {/* Barra superior fija de progreso de lectura */}
      <div
        role="progressbar"
        aria-label={t("readingProgress")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        className={`pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] bg-line/40 transition-opacity duration-200 ${
          progress > 0 ? "opacity-100" : "opacity-0"
        }`}
      >
        <div
          className="h-full bg-gradient-to-r from-olive via-terracotta to-gold transition-[width] duration-150 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Barra flotante compacta con sección actual e índice rápido */}
      {headings.length >= 2 && (
        <div
          aria-hidden={!showStickyNav}
          className={`fixed inset-x-0 top-[3px] z-40 border-b border-line/80 bg-cream/92 backdrop-blur-md transition-all duration-200 ${
            showStickyNav
              ? "translate-y-0 opacity-100"
              : "-translate-y-full opacity-0 pointer-events-none"
          }`}
        >
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-5 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="h-2 w-2 shrink-0 rounded-full bg-olive"
                aria-hidden="true"
              />
              <span className="truncate font-ui text-xs font-medium text-ink sm:text-sm">
                {activeHeading ? activeHeading.text : articleTitle}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              <span className="font-ui text-xs font-medium tabular-nums text-muted">
                {progress}%
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen((prev) => !prev)}
                aria-expanded={drawerOpen}
                aria-haspopup="dialog"
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 font-ui text-xs font-medium text-ink shadow-xs transition-colors hover:border-olive hover:text-olive"
              >
                <TocIcon className="h-3.5 w-3.5 text-terracotta" />
                <span>{t("tocShort")}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cajón móvil / panel flotante del índice */}
      {drawerOpen && headings.length >= 2 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("tocTitle")}
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-start sm:pt-14 sm:px-4"
        >
          {/* Fondo oscuro */}
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />

          {/* Panel de secciones */}
          <div className="relative z-10 flex max-h-[75vh] w-full flex-col rounded-t-2xl border-t border-line bg-surface shadow-2xl sm:max-h-[70vh] sm:max-w-lg sm:rounded-2xl sm:border">
            {/* Indicador visual en móvil */}
            <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-line" />
            </div>

            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <TocIcon className="h-4 w-4 shrink-0 text-terracotta" />
                <h2 className="truncate font-ui text-xs font-semibold uppercase tracking-[0.14em] text-ink">
                  {t("tocTitle")}
                </h2>
                <span className="rounded-full bg-olive/10 px-2 py-0.5 font-ui text-[11px] font-medium tabular-nums text-olive">
                  {progress}%
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label={t("closeToc")}
                className="flex h-7 w-7 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-ink hover:text-ink"
              >
                <CloseIcon className="h-3.5 w-3.5" />
              </button>
            </div>

            <nav aria-label={t("tocTitle")} className="overflow-y-auto px-5 py-4">
              <ol className="space-y-1">
                {headings.map((item) => {
                  const isActive = activeId === item.id;
                  return (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        onClick={(e) => handleJump(e, item.id)}
                        className={`flex items-start gap-2.5 rounded-lg px-3 py-2 font-ui transition-colors ${
                          item.level === 3 ? "pl-7 text-xs sm:text-sm" : "text-sm"
                        } ${
                          isActive
                            ? "bg-olive/10 font-semibold text-olive"
                            : item.level === 3
                            ? "text-muted hover:bg-cream hover:text-ink"
                            : "font-medium text-ink hover:bg-cream hover:text-olive"
                        }`}
                      >
                        <span
                          className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                            isActive ? "bg-olive" : "bg-line"
                          }`}
                          aria-hidden="true"
                        />
                        <span className="leading-snug">{item.text}</span>
                      </a>
                    </li>
                  );
                })}
              </ol>
            </nav>

            <div className="border-t border-line px-5 py-3 flex items-center justify-between">
              <span className="font-ui text-xs text-muted">
                {t("tocSections", { count: headings.length })}
              </span>
              <button
                type="button"
                onClick={handleBackToTop}
                className="font-ui text-xs font-medium text-olive hover:underline"
              >
                ↑ {t("backToTop")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function TocIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M2 4.75A.75.75 0 012.75 4h14.5a.75.75 0 010 1.5H2.75A.75.75 0 012 4.75zm0 5A.75.75 0 012.75 9h10.5a.75.75 0 010 1.5H2.75A.75.75 0 012 9.75zm0 5a.75.75 0 01.75-.75h14.5a.75.75 0 010 1.5H2.75a.75.75 0 01-.75-.75z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function ChevronIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="currentColor"
      className={className}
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

function CloseIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
    </svg>
  );
}
