"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";
import { signOutAction } from "@/app/[locale]/auth/actions";

interface SignOutButtonProps {
  className?: string;
  variant?: "ghost" | "outline" | "danger";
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
    >
      {loading ? "…" : (children ?? t("signOut"))}
    </button>
  );
}
