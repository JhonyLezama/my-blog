"use client";

import { useEffect } from "react";

/** Tope de duración de una lectura, en segundos (4 horas). */
const MAX_DURATION_SECONDS = 14400;
const TRACK_ENDPOINT = "/api/analytics/track";

interface ArticleTrackerProps {
  postId: string;
  postSlug: string;
  locale: string;
}

interface Coords {
  lat: number;
  lng: number;
}

/** UUID v4 válido a partir del reloj y valores aleatorios, para navegadores sin `randomUUID`. */
function createId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    // Continúa con el respaldo manual.
  }

  const bytes = new Uint8Array(16);
  try {
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
  } catch {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  const now = Date.now();
  bytes[0] = (now >>> 24) & 0xff;
  bytes[1] = (now >>> 16) & 0xff;
  bytes[2] = (now >>> 8) & 0xff;
  bytes[3] = now & 0xff;
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Lee la posición solo si el permiso de geolocalización ya está concedido.
 * Nunca dispara el diálogo del navegador: sin permiso concedido devuelve `null`.
 */
async function resolveCoords(): Promise<Coords | null> {
  try {
    const permissions = navigator.permissions;
    if (!permissions?.query) return null;

    const status = await permissions.query({ name: "geolocation" as PermissionName });
    if (status.state !== "granted") return null;

    return await new Promise<Coords | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) =>
          resolve({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          }),
        () => resolve(null),
        { timeout: 3000, maximumAge: 300000 }
      );
    });
  } catch {
    return null;
  }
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

export function ArticleTracker({ postId, postSlug, locale }: ArticleTrackerProps) {
  useEffect(() => {
    try {
      const id = createId();
      const startedAt = new Date().toISOString();
      const path = window.location.pathname;

      let accumulated = 0;
      let visibleSince = Date.now();
      let ended = false;

      function sendEnd(): void {
        if (ended) return;
        ended = true;

        try {
          const now = Date.now();
          const elapsed =
            accumulated + (document.visibilityState === "visible" ? now - visibleSince : 0);
          const durationSeconds = Math.min(
            MAX_DURATION_SECONDS,
            Math.max(0, Math.floor(elapsed / 1000))
          );

          postJson({ kind: "end", id, durationSeconds }, true);
        } catch {
          // Best effort.
        }
      }

      function handleVisibilityChange(): void {
        try {
          if (document.visibilityState === "hidden") {
            accumulated += Date.now() - visibleSince;
            sendEnd();
          } else {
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

      void (async () => {
        try {
          const coords = await resolveCoords();
          postJson(
            {
              kind: "start",
              id,
              postId,
              postSlug,
              locale,
              path,
              startedAt,
              ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
            },
            false
          );
        } catch {
          // Best effort.
        }
      })();

      return () => {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
        window.removeEventListener("pagehide", handlePageHide);
      };
    } catch {
      return;
    }
  }, [postId, postSlug, locale]);

  return null;
}
