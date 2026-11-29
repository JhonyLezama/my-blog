import type { Locale } from "./i18n";
import { mediaUrl } from "./media";

const IMG_SRC = /<img\b[^>]*\bsrc\s*=\s*(["'])(.*?)\1/gi;

/** Primera imagen con URL http(s) del HTML saneado de un artículo. */
export function firstArticleImageUrl(html: string | null): string | null {
  if (!html) return null;
  IMG_SRC.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = IMG_SRC.exec(html)) !== null) {
    const raw = match[2].replace(/&amp;/g, "&").trim();
    try {
      const url = new URL(raw);
      if (url.protocol === "https:" || url.protocol === "http:") {
        return url.toString();
      }
    } catch {
      // src no es una URL absoluta: se prueba con la siguiente imagen.
    }
  }
  return null;
}

/** Usa la miniatura ligera cuando la imagen viene del pipeline de media. */
function cardVariantUrl(url: string): string {
  return url.replace(/-(?:original|800|1600|og)\.webp(?=$|\?)/i, "-400.webp");
}

/**
 * URL de la miniatura del card: portada declarada, o primera imagen del
 * contenido del artículo (el editor no escribe `posts.cover_path`).
 */
export function postCardImageUrl(
  baseUrl: string | undefined,
  coverPath: string | null,
  contentHtml?: string | null
): string | null {
  if (baseUrl && coverPath) return mediaUrl(baseUrl, coverPath, "400");
  const fromContent = firstArticleImageUrl(contentHtml ?? null);
  return fromContent ? cardVariantUrl(fromContent) : null;
}

/** Fecha legible del card, en el idioma del sitio y en UTC estable. */
export function formatPostDate(
  locale: Locale,
  publishedAt: string | null
): string | null {
  if (!publishedAt) return null;
  const date = new Date(publishedAt);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}
