"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageSwitch } from "@/components/language-switch";
import { SignOutButton } from "@/components/sign-out-button";
import { createClient } from "@/lib/supabase/client";

type SiteHeaderProps = {
  logoUrl?: string | null;
  isAdmin?: boolean;
  isAuthenticated?: boolean;
};

export function SiteHeader({
  logoUrl,
  isAdmin = false,
  isAuthenticated = false,
}: SiteHeaderProps) {
  const tNav = useTranslations("nav");
  const tBrand = useTranslations("brand");
  const pathname = usePathname();
  const [authed, setAuthed] = useState(isAuthenticated);
  const [admin, setAdmin] = useState(isAdmin);

  const isHome = pathname === "/";
  const isAdminRoute = pathname.startsWith("/admin");

  useEffect(() => {
    setAuthed(isAuthenticated);
    setAdmin(isAdmin);
  }, [isAuthenticated, isAdmin]);

  useEffect(() => {
    const supabase = createClient();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextAuthed = Boolean(session?.user);
      setAuthed(nextAuthed);
      if (!nextAuthed) {
        setAdmin(false);
        return;
      }

      // Refresca rol en cliente para reflejar cambios de sesión.
      supabase
        .from("profiles")
        .select("role")
        .eq("id", session!.user.id)
        .maybeSingle()
        .then(({ data }) => {
          setAdmin(data?.role === "admin");
        });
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

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/"
            className={`font-ui text-xs sm:text-sm transition-colors ${
              isHome
                ? "font-medium text-ink"
                : "text-muted hover:text-ink"
            }`}
          >
            {tNav("home")}
          </Link>

          {admin ? (
            <Link
              href="/admin"
              className={`flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-olive hover:text-olive ${
                isAdminRoute ? "border-olive text-olive font-medium bg-olive/10" : ""
              }`}
              title={tNav("admin")}
              aria-label={tNav("admin")}
            >
              <UserIcon />
            </Link>
          ) : !authed ? (
            <Link
              href="/auth/signin"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-olive hover:text-olive"
              title={tNav("signIn")}
              aria-label={tNav("signIn")}
            >
              <UserIcon />
            </Link>
          ) : null}

          <div className="h-4 w-px bg-line" aria-hidden="true" />

          <LanguageSwitch />
          <ThemeToggle />

          {authed && <SignOutButton variant="icon" />}
        </div>
      </nav>
    </header>
  );
}

function UserIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="currentColor"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-5.5-2.5a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zM10 12a5.99 5.99 0 00-4.793 2.39A6.483 6.483 0 0010 16.5a6.483 6.483 0 004.793-2.11A5.99 5.99 0 0010 12z"
        clipRule="evenodd"
      />
    </svg>
  );
}
