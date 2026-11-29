"use client";

import { useLocale } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";

export function LanguageSwitch() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  const next = locale === "es" ? "en" : "es";

  return (
    <button
      type="button"
      onClick={() => router.push(pathname, { locale: next })}
      className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center font-ui rounded-full border border-line text-[11px] sm:text-xs font-medium uppercase hover:bg-olive/10 hover:border-olive transition-colors"
      aria-label={`Cambiar a ${next === "es" ? "español" : "inglés"}`}
      title={next.toUpperCase()}
    >
      {next}
    </button>
  );
}
