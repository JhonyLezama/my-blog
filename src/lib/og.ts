import type { Metadata } from "next";
import type { Locale } from "./i18n";
import { mediaUrl } from "./media";
import { firstArticleImageUrl } from "./post-cards";

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

export const OG_BRAND: Record<Locale, { name: string; tagline: string; headline: string }> = {
  es: {
    name: "Aliento",
    tagline: "Fe, salud y vida cotidiana",
    headline: "Palabras que dan aliento",
  },
  en: {
    name: "Aliento",
    tagline: "Faith, health and everyday life",
    headline: "Words that bring encouragement",
  },
};

const PIPELINE_VARIANT_RE = /-(?:original|400|800|1600|og)\.webp(?=$|\?)/i;

/**
 * Si la URL proviene del pipeline de medios, devuelve su variante `og` (1200x630);
 * si es una URL externa, la conserva sin modificar.
 */
export function toOgVariantUrl(url: string): string {
  return url.replace(PIPELINE_VARIANT_RE, "-og.webp");
}

function addUnique(list: string[], url: string | null | undefined) {
  const trimmed = url?.trim();
  if (!trimmed) return;
  if (!list.includes(trimmed)) {
    list.push(trimmed);
  }
}

/**
 * Resuelve en orden de prioridad las posibles URLs de imagen del artículo
 * para la vista previa OG:
 * 1. `post_translations.og_image_path`
 * 2. `posts.cover_path`
 * 3. Primera imagen válida del `content_html`
 */
export function resolveArticleOgImageCandidates(options: {
  baseUrl?: string;
  ogImagePath?: string | null;
  coverPath?: string | null;
  contentHtml?: string | null;
}): string[] {
  const { baseUrl, ogImagePath, coverPath, contentHtml } = options;
  const candidates: string[] = [];

  const trimmedOg = ogImagePath?.trim();
  if (trimmedOg) {
    if (trimmedOg.startsWith("http://") || trimmedOg.startsWith("https://")) {
      addUnique(candidates, toOgVariantUrl(trimmedOg));
      addUnique(candidates, trimmedOg);
    } else if (baseUrl) {
      addUnique(candidates, mediaUrl(baseUrl, trimmedOg, "og"));
      addUnique(candidates, mediaUrl(baseUrl, trimmedOg, "800"));
    }
  }

  const trimmedCover = coverPath?.trim();
  if (trimmedCover && baseUrl) {
    addUnique(candidates, mediaUrl(baseUrl, trimmedCover, "og"));
    addUnique(candidates, mediaUrl(baseUrl, trimmedCover, "800"));
  }

  const fromContent = firstArticleImageUrl(contentHtml ?? null);
  if (fromContent) {
    addUnique(candidates, toOgVariantUrl(fromContent));
    addUnique(candidates, fromContent);
  }

  return candidates;
}

/**
 * Verifica que una URL externa de imagen sea pública (http/https) y no apunte
 * a direcciones locales o privadas (protección SSRF).
 */
export function isSafePublicImageUrl(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return false;
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!hostname) return false;

  if (
    hostname === "localhost" ||
    hostname === "0.0.0.0" ||
    hostname === "::1" ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    return false;
  }

  // Bloquea rangos IPv4 privados / loopback / link-local
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(hostname);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return false;
    }
  }

  // Bloquea IPv6 link-local / unique-local (fe80::, fc00::/7)
  if (hostname.includes(":")) {
    if (
      hostname.startsWith("fe80:") ||
      hostname.startsWith("fc") ||
      hostname.startsWith("fd") ||
      hostname === "::"
    ) {
      return false;
    }
  }

  return true;
}

/** Calcula una versión determinista para invalidar caché de WhatsApp/Facebook si el post cambia. */
export function computeOgVersion(input: {
  updatedAt?: string | null;
  publishedAt?: string | null;
  title?: string | null;
  imageUrl?: string | null;
}): string {
  const raw = [
    input.updatedAt ?? "",
    input.publishedAt ?? "",
    input.title ?? "",
    input.imageUrl ?? "",
  ].join("|");

  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

/** Construye la URL absoluta de la imagen OG para un artículo. */
export function buildArticleOgImageUrl(options: {
  siteOrigin: string;
  locale: Locale;
  slug: string;
  version?: string | null;
}): string {
  const origin = options.siteOrigin.replace(/\/+$/, "");
  const params = new URLSearchParams({
    locale: options.locale,
    slug: options.slug,
  });
  if (options.version) {
    params.set("v", options.version);
  }
  return `${origin}/api/og?${params.toString()}`;
}

/** Construye la URL absoluta de la imagen OG general de marca del sitio. */
export function buildSiteOgImageUrl(options: {
  siteOrigin: string;
  locale: Locale;
}): string {
  const origin = options.siteOrigin.replace(/\/+$/, "");
  return `${origin}/api/og?locale=${encodeURIComponent(options.locale)}`;
}

/** Construye los metadatos SEO + Open Graph + Twitter para un artículo público. */
export function buildPostMetadata(options: {
  locale: Locale;
  slug: string;
  alternateSlugs?: Partial<Record<Locale, string>>;
  siteOrigin: string;
  title: string;
  description?: string | null;
  publishedAt?: string | null;
  ogImageUrl: string;
}): Metadata {
  const origin = options.siteOrigin.replace(/\/+$/, "");
  const canonicalUrl = `${origin}/${options.locale}/blog/${options.slug}`;
  const cleanDescription = options.description || undefined;
  const esSlug = options.alternateSlugs?.es ?? (options.locale === "es" ? options.slug : undefined);
  const enSlug = options.alternateSlugs?.en ?? (options.locale === "en" ? options.slug : undefined);

  const languages: Partial<Record<Locale, string>> = options.alternateSlugs
    ? {
        ...(esSlug ? { es: `${origin}/es/blog/${esSlug}` } : {}),
        ...(enSlug ? { en: `${origin}/en/blog/${enSlug}` } : {}),
      }
    : {
        es: `${origin}/es/blog/${options.slug}`,
        en: `${origin}/en/blog/${options.slug}`,
      };

  return {
    title: options.title,
    description: cleanDescription,
    alternates: {
      canonical: canonicalUrl,
      languages,
    },
    openGraph: {
      type: "article",
      siteName: "Aliento",
      locale: options.locale === "es" ? "es_ES" : "en_US",
      title: options.title,
      description: cleanDescription,
      url: canonicalUrl,
      publishedTime: options.publishedAt ?? undefined,
      images: [
        {
          url: options.ogImageUrl,
          width: OG_WIDTH,
          height: OG_HEIGHT,
          alt: options.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: options.title,
      description: cleanDescription,
      images: [options.ogImageUrl],
    },
  };
}

/** Recorta texto largo respetando límites de palabras para la tarjeta OG. */
export function truncateOgText(text: string | null | undefined, maxLength: number): string {
  const normalized = (text ?? "").replace(/\s+/g, " ").trim();
  if (!normalized) return "";
  if (normalized.length <= maxLength) return normalized;

  const sliced = normalized.slice(0, Math.max(0, maxLength - 1));
  const lastSpace = sliced.lastIndexOf(" ");
  const cut = lastSpace > maxLength * 0.55 ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.trimEnd()}…`;
}

/** Ajusta el tamaño tipográfico del titular según su longitud. */
export function resolveOgTitleFontSize(title: string): number {
  const length = title.trim().length;
  if (length <= 36) return 60;
  if (length <= 64) return 52;
  if (length <= 96) return 44;
  return 38;
}
