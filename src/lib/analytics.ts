import { z } from "zod";

/** Tope de duración de una lectura, en segundos (4 horas). */
export const MAX_DURATION_SECONDS = 14400;

/** Normaliza una duración a un entero entre 0 y `MAX_DURATION_SECONDS`. */
export function capDurationSeconds(value: unknown): number {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.min(MAX_DURATION_SECONDS, Math.max(0, Math.floor(numeric)));
}

export type GeoHeaders = {
  country: string | null;
  region: string | null;
  city: string | null;
};

function readHeader(headers: Headers, name: string): string | null {
  const value = headers.get(name)?.trim();
  return value ? value : null;
}

/** Aproximación de geolocalización a partir de las cabeceras de Vercel. */
export function parseGeoHeaders(headers: Headers): GeoHeaders {
  const country = readHeader(headers, "x-vercel-ip-country");
  const region = readHeader(headers, "x-vercel-ip-country-region");
  const rawCity = readHeader(headers, "x-vercel-ip-city");

  let city: string | null = null;
  if (rawCity) {
    try {
      city = decodeURIComponent(rawCity);
    } catch {
      city = rawCity;
    }
  }

  return { country, region, city };
}

export const trackStartSchema = z.object({
  kind: z.literal("start"),
  id: z.string().uuid(),
  postId: z.string().uuid(),
  postSlug: z.string().min(1).max(200),
  locale: z.enum(["es", "en"]),
  path: z.string().startsWith("/").max(512),
  startedAt: z.string().datetime(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

export const trackEndSchema = z.object({
  kind: z.literal("end"),
  id: z.string().uuid(),
  durationSeconds: z.number(),
});

export const trackPayloadSchema = z.discriminatedUnion("kind", [
  trackStartSchema,
  trackEndSchema,
]);

export function parseTrackPayload(input: unknown) {
  return trackPayloadSchema.safeParse(input);
}

/** Formatea una duración en segundos como minutos legibles (p. ej. `1.5 min`). */
export function formatReadingMinutes(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const minutes = Math.round((safe / 60) * 10) / 10;
  return `${minutes} min`;
}
