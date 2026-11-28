export const VARIANTS = ["original", "400", "800", "1600", "og"] as const;
export type VariantName = (typeof VARIANTS)[number];

/** Ruta base del objeto, organizada por año/mes en UTC. */
export function mediaBasePath(date: Date, uuid: string): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `media/${year}/${month}/${uuid}`;
}

/** Ruta completa de una variante dentro del bucket. */
export function objectPath(base: string, variant: VariantName): string {
  return `${base}-${variant}.webp`;
}

/** Mapa de variantes guardado en `media.variants`. */
export function buildVariantMap(uuid: string): Record<VariantName, string> {
  return {
    original: `${uuid}-original.webp`,
    "400": `${uuid}-400.webp`,
    "800": `${uuid}-800.webp`,
    "1600": `${uuid}-1600.webp`,
    og: `${uuid}-og.webp`,
  };
}

/**
 * URL pública de un objeto del bucket `media`.
 * `path` es la ruta guardada en BD (`media/2026/11/uuid-800.webp`), así que el
 * bucket hay que anteponerlo: la clave real dentro de `media` incluye `media/`.
 */
export function publicUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/$/, "")}/storage/v1/object/public/media/${path}`;
}

/** URL pública de una variante a partir de la ruta base guardada en BD. */
export function mediaUrl(
  baseUrl: string,
  base: string,
  variant: VariantName
): string {
  return publicUrl(baseUrl, objectPath(base, variant));
}
