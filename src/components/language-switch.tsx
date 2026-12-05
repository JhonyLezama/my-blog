"use client";

import { useLocale } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useLocaleAlternates } from "@/components/locale-alternates";

export function LanguageSwitch() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const alternates = useLocaleAlternates();

  const next = locale === "es" ? "en" : "es";

  const handleSwitch = () => {
    const alternatePath = alternates?.[next];
    if (alternatePath) {
      router.push(alternatePath, { locale: next });
      return;
    }
    if (pathname.startsWith("/blog/")) {
      router.push("/", { locale: next });
      return;
    }
    router.push(pathname, { locale: next });
  };

  return (
    <button
      type="button"
      onClick={handleSwitch}
      className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center font-ui rounded-full border border-line text-[11px] sm:text-xs font-medium uppercase hover:bg-olive/10 hover:border-olive transition-colors"
      aria-label={`Cambiar a ${next === "es" ? "español" : "inglés"}`}
      title={next.toUpperCase()}
    >
      {next}
    </button>
  );
}
