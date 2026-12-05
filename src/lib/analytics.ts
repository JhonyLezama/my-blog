import { z } from "zod";
import { locales } from "./i18n";

/** Tope de duración de una lectura, en segundos (4 horas). */
export const MAX_DURATION_SECONDS = 14400;

/** Tipo de página medida por el tracker general. */
export type PageType = "home" | "article" | "other";

const IGNORED_ROUTE_PREFIXES = new Set(["admin", "auth", "api"]);

/** Segmentos de una ruta sin locale, query ni hash. */
function routeSegments(pathname: string): string[] {
  const clean = pathname.split("?")[0]?.split("#")[0] ?? "";
  const segments = clean.split("/").filter(Boolean);
  if (segments.length > 0 && (locales as readonly string[]).includes(segments[0])) {
    segments.shift();
  }
  return segments;
}

/** Clasifica una ruta como home, artículo u otra página. */
export function classifyPageType(pathname: string): PageType {
  const segments = routeSegments(pathname);
  if (segments.length === 0) return "home";
  if (segments[0] === "blog" && segments.length > 1) return "article";
  return "other";
}

/**
 * Indica si el tracker general debe medir esta ruta. Los artículos los mide su
 * propio tracker (necesita `postId`/`postSlug`) y las rutas privadas o de API
 * no se miden.
 */
export function shouldTrackPage(pathname: string): boolean {
  const segments = routeSegments(pathname);
  if (segments.length === 0) return true;
  if (IGNORED_ROUTE_PREFIXES.has(segments[0])) return false;
  return classifyPageType(pathname) !== "article";
}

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

export const pageTypeSchema = z.enum(["home", "article", "other"]);

export const trackStartSchema = z
  .object({
    kind: z.literal("start"),
    id: z.string().uuid(),
    sessionId: z.string().uuid(),
    pageType: pageTypeSchema,
    postId: z.string().uuid().optional(),
    postSlug: z.string().min(1).max(200).optional(),
    locale: z.enum(["es", "en"]),
    path: z.string().startsWith("/").max(512),
    startedAt: z.string().datetime(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.pageType !== "article") return;
    if (!value.postId) {
      ctx.addIssue({
        code: "custom",
        path: ["postId"],
        message: "postId es obligatorio para artículos",
      });
    }
    if (!value.postSlug) {
      ctx.addIssue({
        code: "custom",
        path: ["postSlug"],
        message: "postSlug es obligatorio para artículos",
      });
    }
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

export interface PageViewStartRow {
  id: string;
  session_id: string;
  page_type: PageType;
  post_id: string | null;
  post_slug: string | null;
  locale: string;
  path: string;
  started_at: string;
  duration_seconds: number;
  country: string | null;
  region: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  location_source: "browser" | "ip";
}

/** Convierte un payload de inicio validado en la fila que se guarda en `page_views`. */
export function buildPageViewInsert(
  data: z.infer<typeof trackStartSchema>,
  geo: GeoHeaders
): PageViewStartRow {
  return {
    id: data.id,
    session_id: data.sessionId,
    page_type: data.pageType,
    post_id: data.postId ?? null,
    post_slug: data.postSlug ?? null,
    locale: data.locale,
    path: data.path,
    started_at: data.startedAt,
    duration_seconds: 0,
    country: geo.country,
    region: geo.region,
    city: geo.city,
    lat: data.lat ?? null,
    lng: data.lng ?? null,
    location_source: data.lat != null && data.lng != null ? "browser" : "ip",
  };
}

/** Formatea una duración en segundos como minutos legibles (p. ej. `1.5 min`). */
export function formatReadingMinutes(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const minutes = Math.round((safe / 60) * 10) / 10;
  return `${minutes} min`;
}
