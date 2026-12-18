"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/lib/i18n";
import {
  clearReadingHistory,
  dismissReadingHistoryItem,
  loadReadingHistory,
  MAX_HOME_HISTORY,
  READING_HISTORY_STORAGE_KEY,
  type ReadingHistoryItem,
} from "@/lib/reading-history";

interface ContinueReadingSectionProps {
  locale: Locale;
  /** Permite inyectar ítems iniciales en pruebas unitarias sin depender de localStorage. */
  initialItems?: ReadingHistoryItem[];
}

export function ContinueReadingSection({
  locale,
  initialItems,
}: ContinueReadingSectionProps) {
  const t = useTranslations("home");
  const tPost = useTranslations("post");
  const [items, setItems] = useState<ReadingHistoryItem[]>(() => initialItems ?? []);

  const refresh = useCallback(() => {
    setItems(loadReadingHistory(locale, MAX_HOME_HISTORY));
  }, [locale]);

  useEffect(() => {
    if (initialItems !== undefined) return;
    refresh();

    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === READING_HISTORY_STORAGE_KEY) {
        refresh();
      }
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);

    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [initialItems, refresh]);

  if (items.length === 0) return null;

  const handleDismiss = (slug: string) => {
    const remaining = dismissReadingHistoryItem(locale, slug);
    setItems(remaining.slice(0, MAX_HOME_HISTORY));
  };

  const handleClear = () => {
    clearReadingHistory(locale);
    setItems([]);
  };

  return (
    <section
      aria-label={t("continueTitle")}
      className="space-y-4 rounded-2xl border border-line/80 bg-surface/50 p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <BookmarkIcon className="h-4 w-4 shrink-0 text-terracotta" />
          <h2 className="truncate font-display text-lg font-semibold tracking-tight text-ink sm:text-xl">
            {t("continueTitle")}
          </h2>
        </div>

        <button
          type="button"
          onClick={handleClear}
          className="shrink-0 font-ui text-xs font-medium text-muted transition-colors hover:text-terracotta"
        >
          {t("continueClear")}
        </button>
      </div>

      <Swiper
        className="-mx-4 !px-4 pb-1 sm:mx-0 sm:!px-0"
        slidesPerView={2}
        spaceBetween={10}
        grabCursor
        breakpoints={{
          640: { slidesPerView: 3, spaceBetween: 14 },
          1024: { slidesPerView: 3, spaceBetween: 14 },
        }}
      >
        {items.map((item) => {
          const isCompleted = item.progress >= 95;
          const progressLabel = isCompleted
            ? t("continueCompleted")
            : item.progress > 0
            ? t("continueProgress", { progress: item.progress })
            : t("continueStarted");

          return (
            <SwiperSlide key={`${item.locale}:${item.slug}`} className="!h-auto">
              <div className="group relative flex h-full flex-col justify-between rounded-xl border border-line bg-surface p-3 transition-all hover:border-olive/50 hover:shadow-sm sm:p-4">
              <button
                type="button"
                onClick={() => handleDismiss(item.slug)}
                aria-label={`${t("continueRemove")}: ${item.title}`}
                className="absolute top-3 right-3 flex h-6 w-6 items-center justify-center rounded-full text-muted transition-colors hover:bg-cream hover:text-ink"
              >
                <CloseIcon className="h-3.5 w-3.5" />
              </button>

              <Link
                href={`/blog/${item.slug}`}
                className="flex flex-1 flex-col justify-between gap-2.5 focus:outline-none sm:gap-3"
              >
                <div className="space-y-1 pr-6 sm:space-y-1.5">
                  <p className="truncate font-ui text-[10px] font-medium uppercase tracking-widest text-terracotta">
                    {item.category || t("continueArticleFallback")}
                  </p>
                  <h3 className="font-display text-[15px] font-semibold leading-snug text-ink line-clamp-2 transition-colors group-hover:text-olive sm:text-base">
                    {item.title}
                  </h3>
                </div>

                <div className="space-y-1.5 pt-1 sm:space-y-2">
                  <div className="flex items-center justify-between gap-1.5 font-ui text-[10px] sm:gap-2 sm:text-[11px]">
                    <span className="truncate text-muted">
                      {tPost("readingTime", { minutes: item.readingMinutes })}
                    </span>
                    <span
                      className={`shrink-0 font-medium tabular-nums ${
                        isCompleted
                          ? "text-olive"
                          : item.progress > 0
                          ? "text-terracotta"
                          : "text-muted"
                      }`}
                    >
                      {progressLabel}
                    </span>
                  </div>

                  <div
                    className="h-1 w-full overflow-hidden rounded-full bg-line/80"
                    aria-hidden="true"
                  >
                    <div
                      className={`h-full rounded-full transition-all ${
                        isCompleted ? "bg-olive" : "bg-terracotta"
                      }`}
                      style={{ width: `${Math.max(item.progress, 6)}%` }}
                    />
                  </div>
                </div>
              </Link>
            </div>
            </SwiperSlide>
          );
        })}
      </Swiper>
    </section>
  );
}

function BookmarkIcon({ className = "h-4 w-4" }: { className?: string }) {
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
        d="M10 2c-1.716 0-3.408.106-5.07.31C3.806 2.45 3 3.414 3 4.517V17.25a.75.75 0 001.075.676L10 15.082l5.925 2.844A.75.75 0 0017 17.25V4.517c0-1.103-.806-2.068-1.93-2.207A41.403 41.403 0 0010 2z"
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
