import Link from "next/link";
import { useTranslations } from "next-intl";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageSwitch } from "@/components/language-switch";

export function SiteHeader() {
  const t = useTranslations("nav");

  return (
    <header className="border-b border-line">
      <nav className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Link href="/" className="font-display text-2xl font-semibold tracking-tight">
          Aliento
          <span className="ml-2 hidden font-ui text-xs font-normal text-muted sm:inline">
            {t("home") === "Home" ? "Fe, salud y vida cotidiana" : "Fe, salud y vida cotidiana"}
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <Link href="/blog" className="font-ui text-sm text-muted hover:text-ink">
            {t("home")}
          </Link>
          <Link href="/admin" className="font-ui text-sm text-muted hover:text-ink">
            {t("admin")}
          </Link>
          <LanguageSwitch />
          <ThemeToggle />
        </div>
      </nav>
    </header>
  );
}
