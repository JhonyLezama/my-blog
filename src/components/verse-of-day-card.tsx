import type { Locale } from "@/lib/i18n";
import type { VerseData } from "@/lib/verses";
import { useTranslations } from "next-intl";

interface VerseOfDayCardProps {
  verse: VerseData;
  locale: Locale;
}

export function VerseOfDayCard({ verse }: VerseOfDayCardProps) {
  const t = useTranslations("verse");

  return (
    <aside
      className="relative overflow-hidden rounded-2xl border-l-4 border-gold bg-[color-mix(in_srgb,var(--color-gold)_8%,var(--color-surface))] px-6 py-5"
      aria-label={t("ofTheDay")}
    >
      {/* Icono decorativo libro abierto (top-right) */}
      <svg
        className="absolute right-4 top-4 opacity-10"
        width="56"
        height="56"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
      </svg>

      <div className="relative space-y-3">
        {/* Etiqueta */}
        <p className="font-ui text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">
          {t("ofTheDay")}
        </p>

        {/* Texto bíblico */}
        <blockquote className="font-display text-lg font-medium italic leading-relaxed text-ink sm:text-xl">
          &ldquo;{verse.text}&rdquo;
        </blockquote>

        {/* Referencia */}
        <cite className="block font-ui text-sm font-semibold not-italic text-muted">
          — {verse.reference}
        </cite>
      </div>
    </aside>
  );
}
