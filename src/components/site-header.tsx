"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageSwitch } from "@/components/language-switch";
import { SignOutButton } from "@/components/sign-out-button";
import { createClient } from "@/lib/supabase/client";

export function SiteHeader({ logoUrl }: { logoUrl?: string | null }) {
  const tNav = useTranslations("nav");
  const tBrand = useTranslations("brand");
  const pathname = usePathname();
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const isHome = pathname === "/";
  const isAdmin = pathname.startsWith("/admin");

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data: { session } }) => {
      setIsAuthenticated(Boolean(session?.user));
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsAuthenticated(Boolean(session?.user));
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  return (
    <header className="border-b border-line">
      <nav className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Link href="/" className="group flex items-center gap-2">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt="Logo"
              className="h-11 sm:h-12 w-auto max-w-[200px] sm:max-w-[220px] object-contain transition-opacity group-hover:opacity-90"
            />
          ) : (
            <span className="font-display text-2xl font-semibold tracking-tight text-ink transition-colors group-hover:text-olive">
              {tBrand("name")}
            </span>
          )}
        </Link>

        <div className="flex items-center gap-4">
          <Link
            href="/"
            className={`font-ui text-sm transition-colors ${
              isHome
                ? "font-medium text-ink"
                : "text-muted hover:text-ink"
            }`}
          >
            {tNav("home")}
          </Link>
          <Link
            href="/admin"
            className={`font-ui text-sm transition-colors ${
              isAdmin
                ? "font-medium text-ink"
                : "text-muted hover:text-ink"
            }`}
          >
            {tNav("admin")}
          </Link>
          <div className="h-4 w-px bg-line" aria-hidden="true" />
          <LanguageSwitch />
          <ThemeToggle />
          {(isAuthenticated || isAdmin) && (
            <>
              <div className="h-4 w-px bg-line" aria-hidden="true" />
              <SignOutButton variant="ghost" />
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
