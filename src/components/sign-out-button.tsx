"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";
import { signOutAction } from "@/app/[locale]/auth/actions";

interface SignOutButtonProps {
  className?: string;
  variant?: "ghost" | "outline" | "danger" | "icon";
  children?: React.ReactNode;
}

export function SignOutButton({
  className,
  variant = "outline",
  children,
}: SignOutButtonProps) {
  const t = useTranslations("nav");
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleSignOut = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      await signOutAction();
    } catch (err) {
      console.error("Error signing out:", err);
    } finally {
      router.push("/");
      router.refresh();
    }
  };

  const defaultClasses =
    variant === "danger"
      ? "rounded-full border border-terracotta/40 px-3.5 py-1.5 font-ui text-xs text-terracotta hover:bg-terracotta/10 transition-colors disabled:opacity-50"
      : variant === "icon"
      ? "flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-line text-muted hover:border-terracotta hover:text-terracotta hover:bg-terracotta/10 transition-colors disabled:opacity-50"
      : variant === "ghost"
      ? "font-ui text-xs text-muted hover:text-terracotta transition-colors disabled:opacity-50"
      : "rounded-full border border-line px-3.5 py-1.5 font-ui text-xs text-muted hover:border-terracotta hover:text-terracotta transition-colors disabled:opacity-50";

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={loading}
      className={className ?? defaultClasses}
      title={t("signOut")}
      aria-label={t("signOut")}
    >
      {loading ? (
        "…"
      ) : children ? (
        children
      ) : variant === "icon" ? (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="h-4 w-4"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M3 4.25A2.25 2.25 0 015.25 2h5.5A2.25 2.25 0 0113 4.25v2a.75.75 0 01-1.5 0v-2a.75.75 0 00-.75-.75h-5.5a.75.75 0 00-.75.75v11.5c0 .414.336.75.75.75h5.5a.75.75 0 00.75-.75v-2a.75.75 0 011.5 0v2A2.25 2.25 0 0110.75 18h-5.5A2.25 2.25 0 013 15.75V4.25z"
            clipRule="evenodd"
          />
          <path
            fillRule="evenodd"
            d="M19 10a.75.75 0 00-.75-.75H8.704l2.47-2.47a.75.75 0 10-1.06-1.06l-3.75 3.75a.75.75 0 000 1.06l3.75 3.75a.75.75 0 101.06-1.06L8.704 10.75h9.546A.75.75 0 0019 10z"
            clipRule="evenodd"
          />
        </svg>
      ) : (
        t("signOut")
      )}
    </button>
  );
}
