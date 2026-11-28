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
      className="font-ui rounded-full border border-line px-3 py-1.5 text-xs uppercase hover:bg-olive/10"
      aria-label={`Cambiar a ${next === "es" ? "español" : "inglés"}`}
      title={next.toUpperCase()}
    >
      {next}
    </button>
  );
}
