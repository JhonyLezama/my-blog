"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import type { Locale } from "@/lib/i18n";
import { stripEditorPlaceholders } from "@/lib/editor/sanitize";

export interface ArticleViewProps {
  title: string;
  html: string;
  minutes: number;
  date: string;
  category: string;
  locale: Locale;
  /** En la vista previa, sustituye el enlace de vuelta por una acción local. */
  onBack?: () => void;
}

export function ArticleView({
  title,
  html,
  minutes,
  date,
  category,
  locale,
  onBack,
}: ArticleViewProps) {
  const t = useTranslations("post");

  return (
    <article className="mx-auto max-w-3xl">
      <header className="space-y-3 border-b border-line pb-6">
        <p className="font-ui text-xs uppercase tracking-widest text-terracotta">
          {category}
        </p>
        <h1 className="font-display text-4xl sm:text-5xl">{title}</h1>
        <p className="font-ui text-sm text-muted">
          {date && `${t("published", { date })} · `}
          {t("readingTime", { minutes })}
        </p>
      </header>

      <div
        className="prose prose-lg mt-8 max-w-none font-reading leading-relaxed prose-headings:font-display prose-a:text-olive"
        dangerouslySetInnerHTML={{ __html: stripEditorPlaceholders(html) }}
      />

      <footer className="mt-12 border-t border-line pt-6">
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
