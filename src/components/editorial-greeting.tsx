"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { Locale } from "@/lib/i18n";

interface EditorialGreetingProps {
  locale: Locale;
  className?: string;
}

export function EditorialGreeting({ locale, className = "" }: EditorialGreetingProps) {
  const t = useTranslations("home");
  const [mounted, setMounted] = useState(false);
  const [greetingKey, setGreetingKey] = useState<"greetingMorning" | "greetingAfternoon" | "greetingEvening">("greetingMorning");
  const [dateStr, setDateStr] = useState<string>("");

  useEffect(() => {
    setMounted(true);
    const now = new Date();
    const hour = now.getHours();

    if (hour >= 5 && hour < 12) {
      setGreetingKey("greetingMorning");
    } else if (hour >= 12 && hour < 19) {
      setGreetingKey("greetingAfternoon");
    } else {
      setGreetingKey("greetingEvening");
    }

    try {
      const formatted = new Intl.DateTimeFormat(locale === "es" ? "es-ES" : "en-US", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(now);

      // Capitalizar primera letra (ej. "domingo..." -> "Domingo...")
      const capitalized = formatted.charAt(0).toUpperCase() + formatted.slice(1);
      setDateStr(capitalized);
    } catch {
      setDateStr(now.toLocaleDateString(locale));
    }
  }, [locale]);

  if (!mounted) {
    // Render placeholder compatible con SSR para evitar saltos visuales o hydration mismatches
    return (
      <div className={`flex items-center gap-2 font-ui text-xs uppercase tracking-[0.18em] text-terracotta ${className}`}>
        <span className="h-1.5 w-1.5 rounded-full bg-terracotta/70 animate-pulse" />
        <span>{t("todayEdition")}</span>
      </div>
    );
  }

  return (
    <div className={`flex flex-wrap items-center gap-2 font-ui text-xs tracking-wider text-muted ${className}`}>
      {/* Icono según la hora */}
      <span className="inline-flex items-center text-terracotta font-medium tracking-[0.16em] uppercase">
        {greetingKey === "greetingMorning" && (
          <svg className="mr-1.5 h-3.5 w-3.5 text-amber-600 dark:text-amber-400" viewBox="0 0 20 20" fill="currentColor">
            <path d="M10 2a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0v-1.5A.75.75 0 0110 2zm0 13a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0v-1.5A.75.75 0 0110 15zm8-5a.75.75 0 01-.75.75h-1.5a.75.75 0 010-1.5h1.5A.75.75 0 0118 10zM5 10a.75.75 0 01-.75.75h-1.5a.75.75 0 010-1.5h1.5A.75.75 0 015 10zm10.657-5.657a.75.75 0 010 1.061l-1.06 1.06a.75.75 0 11-1.062-1.06l1.06-1.061a.75.75 0 011.062 0zm-9.193 9.193a.75.75 0 010 1.06l-1.06 1.061a.75.75 0 11-1.062-1.06l1.06-1.062a.75.75 0 011.062 0zm9.193 0a.75.75 0 01-1.062 0l-1.06-1.061a.75.75 0 111.06-1.06l1.062 1.06a.75.75 0 010 1.061zm-9.193-9.193a.75.75 0 01-1.062 0l-1.06-1.06a.75.75 0 011.06-1.062l1.062 1.06a.75.75 0 010 1.062zM10 6a4 4 0 100 8 4 4 0 000-8z" />
          </svg>
        )}
        {greetingKey === "greetingAfternoon" && (
          <svg className="mr-1.5 h-3.5 w-3.5 text-orange-500" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 2a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0v-1.5A.75.75 0 0110 2zm5.657 2.343a.75.75 0 010 1.061l-1.06 1.06a.75.75 0 11-1.062-1.06l1.06-1.061a.75.75 0 011.062 0zM18 10a.75.75 0 01-.75.75h-1.5a.75.75 0 010-1.5h1.5A.75.75 0 0118 10zM5 10a.75.75 0 01-.75.75h-1.5a.75.75 0 010-1.5h1.5A.75.75 0 015 10zm-1.414 4.243a.75.75 0 011.06 0l1.061 1.06a.75.75 0 11-1.06 1.062l-1.061-1.06a.75.75 0 010-1.062zm12.828 0a.75.75 0 010 1.062l-1.06 1.06a.75.75 0 11-1.062-1.06l1.06-1.062a.75.75 0 011.062 0zM10 6a4 4 0 100 8 4 4 0 000-8z" clipRule="evenodd" />
          </svg>
        )}
        {greetingKey === "greetingEvening" && (
          <svg className="mr-1.5 h-3.5 w-3.5 text-indigo-400" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M7.455 2.004a.75.75 0 01.26.77 7 7 0 009.958 7.967.75.75 0 011.067.853A8.5 8.5 0 116.647 1.921a.75.75 0 01.808.083z" clipRule="evenodd" />
          </svg>
        )}
        <span>{t(greetingKey)}</span>
      </span>

      <span className="text-line select-none">•</span>

      {/* Fecha editorial */}
      <span className="text-ink/80 font-medium">
        {dateStr}
      </span>
    </div>
  );
}
