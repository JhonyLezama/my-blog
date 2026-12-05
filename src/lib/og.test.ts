import { describe, expect, it } from "vitest";
import {
  OG_HEIGHT,
  OG_WIDTH,
  buildArticleOgImageUrl,
  buildPostMetadata,
  buildSiteOgImageUrl,
  computeOgVersion,
  isSafePublicImageUrl,
  resolveArticleOgImageCandidates,
  resolveOgTitleFontSize,
  toOgVariantUrl,
  truncateOgText,
} from "./og";

describe("toOgVariantUrl", () => {
  it("actualiza las variantes del pipeline de medios a -og.webp", () => {
    expect(toOgVariantUrl("https://x.supabase.co/storage/v1/object/public/media/media/2026/11/a-800.webp")).toBe(
      "https://x.supabase.co/storage/v1/object/public/media/media/2026/11/a-og.webp"
    );
    expect(toOgVariantUrl("https://x.supabase.co/media/a-original.webp?v=1")).toBe(
      "https://x.supabase.co/media/a-og.webp?v=1"
    );
  });

  it("conserva URLs externas sin patrón de variante", () => {
    expect(toOgVariantUrl("https://cdn.example.com/photo.jpg")).toBe(
      "https://cdn.example.com/photo.jpg"
    );
  });
});

describe("resolveArticleOgImageCandidates", () => {
  const baseUrl = "https://x.supabase.co";

  it("prioriza ogImagePath, luego coverPath y luego la primera imagen del HTML", () => {
    const candidates = resolveArticleOgImageCandidates({
      baseUrl,
      ogImagePath: "media/2026/11/custom-og",
      coverPath: "media/2026/11/cover",
      contentHtml: '<p>Hola</p><img src="https://x.supabase.co/storage/v1/object/public/media/media/2026/11/inline-800.webp" />',
    });

    expect(candidates).toEqual([
      "https://x.supabase.co/storage/v1/object/public/media/media/2026/11/custom-og-og.webp",
      "https://x.supabase.co/storage/v1/object/public/media/media/2026/11/custom-og-800.webp",
      "https://x.supabase.co/storage/v1/object/public/media/media/2026/11/cover-og.webp",
      "https://x.supabase.co/storage/v1/object/public/media/media/2026/11/cover-800.webp",
      "https://x.supabase.co/storage/v1/object/public/media/media/2026/11/inline-og.webp",
      "https://x.supabase.co/storage/v1/object/public/media/media/2026/11/inline-800.webp",
    ]);
  });

  it("extrae la primera imagen del contenido cuando no hay ogImagePath ni coverPath", () => {
    const candidates = resolveArticleOgImageCandidates({
      baseUrl,
      ogImagePath: null,
      coverPath: null,
      contentHtml:
        '<p>Texto</p><img src="https://x.supabase.co/storage/v1/object/public/media/media/2026/11/foto-800.webp" /><img src="https://example.com/segunda.jpg" />',
    });

    expect(candidates).toEqual([
      "https://x.supabase.co/storage/v1/object/public/media/media/2026/11/foto-og.webp",
      "https://x.supabase.co/storage/v1/object/public/media/media/2026/11/foto-800.webp",
    ]);
  });

  it("devuelve lista vacía si el artículo no tiene imágenes", () => {
    expect(
      resolveArticleOgImageCandidates({
        baseUrl,
        ogImagePath: null,
        coverPath: null,
        contentHtml: "<p>Solo texto</p>",
      })
    ).toEqual([]);
  });
});

describe("isSafePublicImageUrl", () => {
  it("acepta URLs públicas https/http", () => {
    expect(isSafePublicImageUrl("https://abc.supabase.co/storage/v1/a.webp")).toBe(true);
    expect(isSafePublicImageUrl("http://cdn.ejemplo.com/foto.jpg")).toBe(true);
  });

  it("rechaza direcciones locales, privadas o protocolos inválidos", () => {
    expect(isSafePublicImageUrl("http://localhost:3000/a.png")).toBe(false);
    expect(isSafePublicImageUrl("http://127.0.0.1/a.png")).toBe(false);
    expect(isSafePublicImageUrl("http://169.254.169.254/latest")).toBe(false);
    expect(isSafePublicImageUrl("http://10.0.0.1/a.png")).toBe(false);
    expect(isSafePublicImageUrl("http://192.168.1.5/a.png")).toBe(false);
    expect(isSafePublicImageUrl("http://172.16.0.1/a.png")).toBe(false);
    expect(isSafePublicImageUrl("data:image/png;base64,abc")).toBe(false);
    expect(isSafePublicImageUrl("file:///etc/passwd")).toBe(false);
  });
});

describe("buildArticleOgImageUrl & buildPostMetadata", () => {
  it("construye openGraph.images y twitter.images con dimensiones 1200x630", () => {
    const version = computeOgVersion({
      updatedAt: "2026-12-05T10:00:00Z",
      title: "Paz en la tormenta",
      imageUrl: null,
    });
    const ogUrl = buildArticleOgImageUrl({
      siteOrigin: "https://aliento.blog/",
      locale: "es",
      slug: "paz-en-la-tormenta",
      version,
    });

    expect(ogUrl).toBe(
      `https://aliento.blog/api/og?locale=es&slug=paz-en-la-tormenta&v=${version}`
    );

    const metadata = buildPostMetadata({
      locale: "es",
      slug: "paz-en-la-tormenta",
      siteOrigin: "https://aliento.blog/",
      title: "Paz en la tormenta",
      description: "Una reflexión para hoy",
      publishedAt: "2026-12-05T10:00:00Z",
      ogImageUrl: ogUrl,
    });

    expect(metadata.openGraph).toMatchObject({
      type: "article",
      siteName: "Aliento",
      locale: "es_ES",
      url: "https://aliento.blog/es/blog/paz-en-la-tormenta",
      images: [
        {
          url: ogUrl,
          width: OG_WIDTH,
          height: OG_HEIGHT,
          alt: "Paz en la tormenta",
        },
      ],
    });

    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      title: "Paz en la tormenta",
      images: [ogUrl],
    });
  });

  it("usa alternateSlugs reales para alternates.languages cuando existen", () => {
    const metadata = buildPostMetadata({
      locale: "es",
      slug: "paz-en-la-tormenta",
      alternateSlugs: {
        es: "paz-en-la-tormenta",
        en: "peace-in-the-storm",
      },
      siteOrigin: "https://aliento.blog",
      title: "Paz en la tormenta",
      ogImageUrl: "https://aliento.blog/api/og?locale=es&slug=paz-en-la-tormenta",
    });

    expect(metadata.alternates?.languages).toEqual({
      es: "https://aliento.blog/es/blog/paz-en-la-tormenta",
      en: "https://aliento.blog/en/blog/peace-in-the-storm",
    });
  });

  it("construye la URL OG general del sitio", () => {
    expect(
      buildSiteOgImageUrl({ siteOrigin: "https://aliento.blog/", locale: "en" })
    ).toBe("https://aliento.blog/api/og?locale=en");
  });
});

describe("helpers tipográficos OG", () => {
  it("recorta texto respetando palabras", () => {
    expect(truncateOgText("Hola   mundo   bonito", 50)).toBe("Hola mundo bonito");
    expect(truncateOgText("Uno dos tres cuatro cinco seis", 18)).toBe("Uno dos tres…");
  });

  it("escala el tamaño de fuente según la longitud del título", () => {
    expect(resolveOgTitleFontSize("Título corto")).toBe(60);
    expect(resolveOgTitleFontSize("A".repeat(50))).toBe(52);
    expect(resolveOgTitleFontSize("A".repeat(80))).toBe(44);
    expect(resolveOgTitleFontSize("A".repeat(120))).toBe(38);
  });
});
