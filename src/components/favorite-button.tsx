"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { Locale } from "@/lib/i18n";
import {
  FAVORITES_CHANGED_EVENT,
  FAVORITES_STORAGE_KEY,
  isPostFavorite,
  toggleFavorite,
} from "@/lib/favorites";

interface FavoriteButtonProps {
  slug: string;
  locale: Locale;
  title: string;
  category?: string | null;
  readingMinutes: number;
  /** Variante visual: "pill" (con texto) o "icon" (solo icono). */
  variant?: "pill" | "icon";
  className?: string;
}

export function FavoriteButton({
  slug,
  locale,
  title,
  category,
  readingMinutes,
  variant = "pill",
  className = "",
}: FavoriteButtonProps) {
  const t = useTranslations("post");
  const [saved, setSaved] = useState(false);

  const refresh = useCallback(() => {
    setSaved(isPostFavorite(locale, slug));
  }, [locale, slug]);

  useEffect(() => {
    refresh();

    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === FAVORITES_STORAGE_KEY) {
        refresh();
      }
    };
    const handleChanged = () => refresh();

    window.addEventListener("storage", handleStorage);
    window.addEventListener(FAVORITES_CHANGED_EVENT, handleChanged);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(FAVORITES_CHANGED_EVENT, handleChanged);
    };
  }, [refresh]);

  const handleToggle = () => {
    const result = toggleFavorite({
      slug,
      locale,
      title,
      category: category ?? null,
      readingMinutes,
    });
    setSaved(result.saved);
  };

  const label = saved ? t("savedLabel") : t("save");
  const ariaLabel = saved ? t("unsaveAria") : t("saveAria");

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={handleToggle}
        aria-label={ariaLabel}
        aria-pressed={saved}
        title={label}
        className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
          saved
            ? "border-terracotta/40 bg-terracotta/10 text-terracotta"
            : "border-line bg-surface text-muted hover:border-terracotta/40 hover:text-terracotta"
        } ${className}`}
      >
        <BookmarkIcon className="h-4 w-4" filled={saved} />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={ariaLabel}
      aria-pressed={saved}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-ui text-xs font-medium transition-colors ${
        saved
          ? "border-terracotta/40 bg-terracotta/10 text-terracotta"
          : "border-line bg-surface text-muted hover:border-terracotta/40 hover:text-terracotta"
      } ${className}`}
    >
      <BookmarkIcon className="h-3.5 w-3.5" filled={saved} />
      <span>{label}</span>
    </button>
  );
}

function BookmarkIcon({
  className = "h-4 w-4",
  filled = false,
}: {
  className?: string;
  filled?: boolean;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.8}
      className={className}
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0111.186 0z"
      />
    </svg>
  );
}
