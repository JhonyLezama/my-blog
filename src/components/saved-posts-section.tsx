"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/lib/i18n";
import {
  FAVORITES_CHANGED_EVENT,
  FAVORITES_STORAGE_KEY,
  MAX_HOME_FAVORITES,
  clearFavorites,
  loadFavorites,
  removeFavoriteItem,
  type FavoriteItem,
} from "@/lib/favorites";

interface SavedPostsSectionProps {
  locale: Locale;
  /** Permite inyectar ítems iniciales en pruebas sin depender de localStorage. */
  initialItems?: FavoriteItem[];
}

export function SavedPostsSection({ locale, initialItems }: SavedPostsSectionProps) {
  const t = useTranslations("home");
  const tPost = useTranslations("post");
  const [items, setItems] = useState<FavoriteItem[]>(() => initialItems ?? []);

  const refresh = useCallback(() => {
    setItems(loadFavorites(locale, MAX_HOME_FAVORITES));
  }, [locale]);

  useEffect(() => {
    if (initialItems !== undefined) return;
    refresh();

    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === FAVORITES_STORAGE_KEY) {
        refresh();
      }
    };
    const handleChanged = () => refresh();

    window.addEventListener("storage", handleStorage);
    window.addEventListener(FAVORITES_CHANGED_EVENT, handleChanged);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(FAVORITES_CHANGED_EVENT, handleChanged);
      window.removeEventListener("focus", refresh);
    };
  }, [initialItems, refresh]);

  if (items.length === 0) return null;

  const handleRemove = (slug: string) => {
    const remaining = removeFavoriteItem(locale, slug);
    setItems(remaining.slice(0, MAX_HOME_FAVORITES));
  };

  const handleClear = () => {
    clearFavorites(locale);
    setItems([]);
  };

  return (
    <section
      aria-label={t("savedTitle")}
      className="space-y-4 rounded-2xl border border-line/80 bg-surface/50 p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <BookmarkIcon className="h-4 w-4 shrink-0 text-terracotta" />
          <h2 className="truncate font-display text-lg font-semibold tracking-tight text-ink sm:text-xl">
            {t("savedTitle")}
          </h2>
        </div>

        <button
          type="button"
          onClick={handleClear}
          className="shrink-0 font-ui text-xs font-medium text-muted transition-colors hover:text-terracotta"
        >
          {t("savedClear")}
        </button>
      </div>

      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-3.5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
        {items.map((item) => (
          <div
            key={`${item.locale}:${item.slug}`}
            className="group relative flex w-[78vw] max-w-[290px] shrink-0 snap-start flex-col justify-between rounded-xl border border-line bg-surface p-4 transition-all hover:border-olive/50 hover:shadow-sm sm:w-auto sm:max-w-none"
          >
            <button
              type="button"
              onClick={() => handleRemove(item.slug)}
              aria-label={`${t("savedRemove")}: ${item.title}`}
              className="absolute top-3 right-3 flex h-6 w-6 items-center justify-center rounded-full text-muted transition-colors hover:bg-cream hover:text-ink"
            >
              <CloseIcon className="h-3.5 w-3.5" />
            </button>

            <Link
              href={`/blog/${item.slug}`}
              className="flex flex-1 flex-col justify-between gap-3 focus:outline-none"
            >
              <div className="space-y-1.5 pr-6">
                <p className="truncate font-ui text-[10px] font-medium uppercase tracking-widest text-terracotta">
                  {item.category || t("savedArticleFallback")}
                </p>
                <h3 className="font-display text-base font-semibold leading-snug text-ink line-clamp-2 transition-colors group-hover:text-olive">
                  {item.title}
                </h3>
              </div>

              <div className="pt-1 font-ui text-[11px] text-muted">
                {tPost("readingTime", { minutes: item.readingMinutes })}
              </div>
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}

function BookmarkIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M6.32 2.577a49.255 49.255 0 0111.36 0c1.497.174 2.57 1.46 2.57 2.93V21a.75.75 0 01-1.085.67L12 18.089l-7.165 3.583A.75.75 0 013.75 21V5.507c0-1.47 1.073-2.756 2.57-2.93z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function CloseIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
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
