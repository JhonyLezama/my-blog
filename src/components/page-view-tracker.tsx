"use client";

import { useEffect } from "react";
import { usePathname } from "@/i18n/navigation";
import { classifyPageType, shouldTrackPage, type PageType } from "@/lib/analytics";
import { createId, getOrCreateSessionId } from "@/lib/analytics-session";

/** Tope de duración de una lectura, en segundos (4 horas). */
const MAX_DURATION_SECONDS = 14400;
const TRACK_ENDPOINT = "/api/analytics/track";

interface PageViewTrackerProps {
  locale: string;
  postId?: string;
  postSlug?: string;
}

function postJson(payload: unknown, useBeacon: boolean): void {
  try {
    const json = JSON.stringify(payload);

    if (useBeacon && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([json], { type: "application/json" });
      if (navigator.sendBeacon(TRACK_ENDPOINT, blob)) return;
    }

    fetch(TRACK_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: json,
      keepalive: true,
    }).catch(() => {
      // El seguimiento es de mejor esfuerzo: nunca interrumpe la lectura.
    });
  } catch {
    // Silencio total: la analítica no debe afectar la experiencia.
  }
}

/**
 * Mide una página. Con `postId`/`postSlug` mide un artículo; sin ellos, el
 * tracker general mide home y páginas de contenido, y deja los artículos y las
 * rutas privadas a sus componentes correspondientes.
 */
export function PageViewTracker({ locale, postId, postSlug }: PageViewTrackerProps) {
  const pathname = usePathname();

  useEffect(() => {
    const hasPostMetadata = Boolean(postId && postSlug);
    if (!hasPostMetadata && !shouldTrackPage(pathname)) return;

    const pageType: PageType = hasPostMetadata ? "article" : classifyPageType(pathname);
    if (pageType === "article" && !hasPostMetadata) return;

    try {
      const id = createId();
      const sessionId = getOrCreateSessionId(window.sessionStorage);
      const startedAt = new Date().toISOString();
      const path = window.location.pathname;

      let accumulated = 0;
      let visibleSince: number | null =
        document.visibilityState === "visible" ? Date.now() : null;

      function currentElapsedMs(): number {
        return accumulated + (visibleSince !== null ? Date.now() - visibleSince : 0);
      }

      function sendEnd(): void {
        try {
          const durationSeconds = Math.min(
            MAX_DURATION_SECONDS,
            Math.max(0, Math.floor(currentElapsedMs() / 1000))
          );

          postJson({ kind: "end", id, durationSeconds }, true);
        } catch {
          // Best effort.
        }
      }

      function handleVisibilityChange(): void {
        try {
          if (document.visibilityState === "hidden") {
            if (visibleSince !== null) {
              accumulated += Date.now() - visibleSince;
              visibleSince = null;
            }
            sendEnd();
          } else if (visibleSince === null) {
            visibleSince = Date.now();
          }
        } catch {
          // Best effort.
        }
      }

      function handlePageHide(): void {
        try {
          sendEnd();
        } catch {
          // Best effort.
        }
      }

      document.addEventListener("visibilitychange", handleVisibilityChange);
      window.addEventListener("pagehide", handlePageHide);

      // El inicio se envía de inmediato para no perder visitas cortas ni
      // competir con el cierre de la página. La geolocalización precisa es
      // best-effort según producto; la ubicación por IP sigue disponible.
      postJson(
        {
          kind: "start",
          id,
          sessionId,
          pageType,
          postId,
          postSlug,
          locale,
          path,
          startedAt,
        },
        false
      );

      return () => {
        try {
          sendEnd();
        } catch {
          // Best effort.
        }
        document.removeEventListener("visibilitychange", handleVisibilityChange);
        window.removeEventListener("pagehide", handlePageHide);
      };
    } catch {
      return;
    }
  }, [postId, postSlug, locale, pathname]);

  return null;
}
