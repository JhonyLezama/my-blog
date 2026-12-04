"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

export function AccessToast() {
  const t = useTranslations("access");
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  const errorCode = searchParams.get("error");

  useEffect(() => {
    if (errorCode !== "unauthorized") return;

    setVisible(true);

    const params = new URLSearchParams(searchParams.toString());
    params.delete("error");
    const nextQuery = params.toString();
    const cleanUrl = nextQuery ? `${pathname}?${nextQuery}` : pathname;
    window.history.replaceState(null, "", cleanUrl);

    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 6500);

    return () => {
      window.clearTimeout(timer);
    };
  }, [errorCode, pathname, searchParams]);

  if (!visible) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed bottom-5 right-5 z-50 flex max-w-sm items-start gap-3 rounded-xl border border-terracotta/40 bg-surface px-4 py-3 shadow-lg"
    >
      <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-terracotta/15 text-terracotta">
        <span className="font-ui text-xs font-bold">!</span>
      </div>
      <div className="flex-1 space-y-0.5">
        <p className="font-ui text-sm font-semibold text-ink">
          {t("unauthorizedTitle")}
        </p>
        <p className="font-ui text-xs leading-relaxed text-muted">
          {t("unauthorizedMessage")}
        </p>
      </div>
      <button
        type="button"
        onClick={() => setVisible(false)}
        aria-label={t("close")}
        className="rounded-md px-1.5 py-0.5 font-ui text-sm text-muted hover:text-ink"
      >
        ×
      </button>
    </div>
  );
}
