import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import sharp from "sharp";
import { fetchAuthorProfile } from "@/lib/authors";
import { fetchSiteBranding } from "@/lib/branding";
import { isLocale, type Locale } from "@/lib/i18n";
import {
  OG_BRAND,
  OG_HEIGHT,
  OG_WIDTH,
  isSafePublicImageUrl,
  resolveArticleOgImageCandidates,
  resolveOgTitleFontSize,
  truncateOgText,
} from "@/lib/og";
import { isPubliclyVisible, publicVisibilityQuery } from "@/lib/posts-visibility";
import { readingMinutes } from "@/lib/reading-time";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const MAX_REMOTE_IMAGE_BYTES = 15 * 1024 * 1024;
const IMAGE_FETCH_TIMEOUT_MS = 4000;
const LOGO_FETCH_TIMEOUT_MS = 2000;
const FONT_FETCH_TIMEOUT_MS = 1500;
const MIN_ARTICLE_IMAGE_DIMENSION = 200;

const CACHE_HEADERS = {
  "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
};

type OgFontOption = {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 500 | 600 | 700;
  style: "normal";
};

let cachedFontsPromise: Promise<OgFontOption[] | undefined> | null = null;

async function fetchGoogleFontTtf(cssUrl: string): Promise<ArrayBuffer | null> {
  try {
    const cssRes = await fetch(cssUrl, {
      headers: {
        // Un User-Agent clásico hace que Google Fonts devuelva TTF en lugar de WOFF2 (compatible con Satori).
        "User-Agent": "Mozilla/5.0 (Windows NT 6.1; Trident/7.0; rv:11.0) like Gecko",
      },
      signal: AbortSignal.timeout(FONT_FETCH_TIMEOUT_MS),
    });
    if (!cssRes.ok) return null;
    const css = await cssRes.text();
    const match = /src:\s*url\(([^)]+)\)\s*format\(['"]?(?:truetype|opentype|woff)['"]?\)/i.exec(
      css
    ) ?? /url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.(?:ttf|otf|woff))\)/i.exec(css);
    if (!match?.[1]) return null;

    const fontRes = await fetch(match[1], {
      signal: AbortSignal.timeout(FONT_FETCH_TIMEOUT_MS),
    });
    if (!fontRes.ok) return null;
    return await fontRes.arrayBuffer();
  } catch {
    return null;
  }
}

async function loadOgFonts(): Promise<OgFontOption[] | undefined> {
  if (!cachedFontsPromise) {
    cachedFontsPromise = (async () => {
      const [serifData, sansData] = await Promise.all([
        fetchGoogleFontTtf(
          "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,700&display=swap"
        ),
        fetchGoogleFontTtf(
          "https://fonts.googleapis.com/css2?family=Inter:wght@500;700&display=swap"
        ),
      ]);

      const fonts: OgFontOption[] = [];
      if (serifData) {
        fonts.push({
          name: "Fraunces",
          data: serifData,
          weight: 700,
          style: "normal",
        });
      }
      if (sansData) {
        fonts.push({
          name: "Inter",
          data: sansData,
          weight: 500,
          style: "normal",
        });
      }
      return fonts.length > 0 ? fonts : undefined;
    })().then((result) => {
      // Si falló por red temporalmente, permitimos reintentar en la siguiente petición.
      if (!result) cachedFontsPromise = null;
      return result;
    });
  }
  return cachedFontsPromise;
}

async function fetchRemoteBuffer(
  url: string,
  timeoutMs: number
): Promise<Buffer | null> {
  if (!isSafePublicImageUrl(url)) return null;

  try {
    const response = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) return null;
    if (response.url && !isSafePublicImageUrl(response.url)) return null;

    const contentLength = Number(response.headers.get("content-length") ?? "0");
    if (contentLength > MAX_REMOTE_IMAGE_BYTES) return null;

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_REMOTE_IMAGE_BYTES) {
      return null;
    }

    return Buffer.from(arrayBuffer);
  } catch {
    return null;
  }
}

async function fetchAndConvertArticleImage(candidates: string[]): Promise<Buffer | null> {
  for (const url of candidates) {
    const raw = await fetchRemoteBuffer(url, IMAGE_FETCH_TIMEOUT_MS);
    if (!raw) continue;

    try {
      const image = sharp(raw, { failOn: "error" });
      const meta = await image.metadata();
      if (
        !meta.width ||
        !meta.height ||
        meta.width < MIN_ARTICLE_IMAGE_DIMENSION ||
        meta.height < MIN_ARTICLE_IMAGE_DIMENSION
      ) {
        continue;
      }

      return await image
        .rotate()
        .resize(OG_WIDTH, OG_HEIGHT, {
          fit: "cover",
          position: "attention",
        })
        .jpeg({ quality: 86, mozjpeg: true })
        .toBuffer();
    } catch {
      // Probamos con la siguiente URL candidata si esta no es decodificable.
    }
  }

  return null;
}

async function fetchLogoDataUri(logoUrl: string | null): Promise<string | null> {
  if (!logoUrl) return null;
  const raw = await fetchRemoteBuffer(logoUrl, LOGO_FETCH_TIMEOUT_MS);
  if (!raw) return null;

  try {
    const png = await sharp(raw, { failOn: "error" })
      .resize({ height: 52, width: 220, fit: "inside", withoutEnlargement: true })
      .png()
      .toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

function renderBrandedOgImage(options: {
  locale: Locale;
  title: string;
  excerpt?: string | null;
  category?: string | null;
  metaLine?: string | null;
  logoDataUri?: string | null;
  fonts?: OgFontOption[];
}) {
  const brand = OG_BRAND[options.locale];
  const title = truncateOgText(options.title, 115) || brand.headline;
  const excerpt = truncateOgText(options.excerpt, 145);
  const titleSize = resolveOgTitleFontSize(title);
  const hasSerif = Boolean(options.fonts?.some((f) => f.name === "Fraunces"));
  const hasSans = Boolean(options.fonts?.some((f) => f.name === "Inter"));
  const displayFont = hasSerif ? "Fraunces, sans-serif" : "sans-serif";
  const uiFont = hasSans ? "Inter, sans-serif" : "sans-serif";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#FAF7F2",
          color: "#1E2420",
          padding: "56px 68px",
          position: "relative",
          fontFamily: uiFont,
        }}
      >
        {/* Franja superior editorial */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 10,
            background: "linear-gradient(90deg, #5C6B4F 0%, #C9A227 55%, #C06B43 100%)",
            display: "flex",
          }}
        />

        {/* Detalle decorativo cálido */}
        <div
          style={{
            position: "absolute",
            top: -120,
            right: -120,
            width: 420,
            height: 420,
            borderRadius: "9999px",
            background: "rgba(92, 107, 79, 0.08)",
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -140,
            left: -100,
            width: 360,
            height: 360,
            borderRadius: "9999px",
            background: "rgba(192, 107, 67, 0.07)",
            display: "flex",
          }}
        />

        {/* Cabecera: marca + categoría */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {options.logoDataUri ? (
              <img
                src={options.logoDataUri}
                alt={brand.name}
                style={{ height: 52, objectFit: "contain" }}
              />
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <div
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: 14,
                    backgroundColor: "#4A5D4E",
                    color: "#FFFFFF",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 32,
                    fontWeight: 700,
                    fontFamily: displayFont,
                  }}
                >
                  A
                </div>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span
                    style={{
                      fontSize: 28,
                      fontWeight: 700,
                      letterSpacing: "-0.02em",
                      color: "#1E2420",
                      fontFamily: displayFont,
                    }}
                  >
                    {brand.name}
                  </span>
                  <span
                    style={{
                      fontSize: 16,
                      color: "#6B6560",
                    }}
                  >
                    {brand.tagline}
                  </span>
                </div>
              </div>
            )}
          </div>

          {options.category ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                padding: "10px 20px",
                borderRadius: 9999,
                backgroundColor: "rgba(192, 107, 67, 0.12)",
                border: "1px solid rgba(192, 107, 67, 0.28)",
                color: "#C06B43",
                fontSize: 18,
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
              }}
            >
              {options.category}
            </div>
          ) : null}
        </div>

        {/* Contenido central: titular + resumen */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 20,
            maxWidth: "100%",
            marginTop: 12,
            marginBottom: 12,
          }}
        >
          <div
            style={{
              fontSize: titleSize,
              fontWeight: 700,
              lineHeight: 1.14,
              letterSpacing: "-0.02em",
              color: "#1E2420",
              fontFamily: displayFont,
              display: "flex",
            }}
          >
            {title}
          </div>

          {excerpt && title.length <= 105 ? (
            <div
              style={{
                fontSize: 25,
                lineHeight: 1.4,
                color: "#6B6560",
                display: "flex",
              }}
            >
              {excerpt}
            </div>
          ) : null}
        </div>

        {/* Pie editorial */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "2px solid #E6E0D6",
            paddingTop: 24,
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              fontSize: 20,
              color: "#5C6B4F",
              fontWeight: 600,
            }}
          >
            <div
              style={{
                width: 28,
                height: 4,
                borderRadius: 2,
                backgroundColor: "#C9A227",
                display: "flex",
              }}
            />
            <span>{options.metaLine || brand.tagline}</span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              fontSize: 18,
              color: "#6B6560",
            }}
          >
            {brand.name}
          </div>
        </div>
      </div>
    ),
    {
      width: OG_WIDTH,
      height: OG_HEIGHT,
      fonts: options.fonts,
      headers: CACHE_HEADERS,
    }
  );
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawLocale = searchParams.get("locale") ?? "";
  const locale: Locale = isLocale(rawLocale) ? rawLocale : "es";
  const slug = searchParams.get("slug")?.trim() || null;

  const supabase = await createClient();

  if (!slug) {
    const [branding, fonts] = await Promise.all([
      fetchSiteBranding(supabase),
      loadOgFonts(),
    ]);
    const logoDataUri = await fetchLogoDataUri(branding.logoUrl);
    const brand = OG_BRAND[locale];

    return renderBrandedOgImage({
      locale,
      title: brand.headline,
      excerpt:
        locale === "en"
          ? "Reflections, testimonies and health advice from an Adventist perspective."
          : "Reflexiones, testimonios y consejos de salud desde la fe adventista.",
      metaLine: brand.tagline,
      logoDataUri,
      fonts,
    });
  }

  const visibility = publicVisibilityQuery();
  const { data } = await supabase
    .from("post_translations")
    .select(
      `title, excerpt, content_html, seo_title, seo_description, og_image_path, reading_minutes,
       posts!inner(status, published_at, cover_path, author_id, categories(name_es, name_en))`
    )
    .eq("locale", locale)
    .eq("slug", slug)
    .eq("is_published", true)
    .in("posts.status", visibility.statuses)
    .lte("posts.published_at", visibility.until)
    .maybeSingle();

  if (!data) {
    return new NextResponse("Not found", { status: 404 });
  }

  const row = data as unknown as {
    title: string;
    excerpt: string | null;
    content_html: string;
    seo_title: string | null;
    seo_description: string | null;
    og_image_path: string | null;
    reading_minutes: number | null;
    posts: {
      status: string;
      published_at: string | null;
      cover_path: string | null;
      author_id: string | null;
      categories: { name_es: string; name_en: string } | null;
    };
  };

  if (
    !isPubliclyVisible({
      status: row.posts.status,
      publishedAt: row.posts.published_at,
    })
  ) {
    return new NextResponse("Not found", { status: 404 });
  }

  const candidates = resolveArticleOgImageCandidates({
    baseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    ogImagePath: row.og_image_path,
    coverPath: row.posts.cover_path,
    contentHtml: row.content_html,
  });

  if (candidates.length > 0) {
    const photoBuffer = await fetchAndConvertArticleImage(candidates);
    if (photoBuffer) {
      return new NextResponse(new Uint8Array(photoBuffer), {
        status: 200,
        headers: {
          "Content-Type": "image/jpeg",
          ...CACHE_HEADERS,
        },
      });
    }
  }

  const [branding, author, fonts] = await Promise.all([
    fetchSiteBranding(supabase),
    fetchAuthorProfile(supabase, row.posts.author_id),
    loadOgFonts(),
  ]);
  const logoDataUri = await fetchLogoDataUri(branding.logoUrl);

  const minutes = row.reading_minutes || readingMinutes(row.content_html);
  const readingLabel =
    locale === "en" ? `${minutes} min read` : `${minutes} min de lectura`;
  const authorName = author?.name || OG_BRAND[locale].name;
  const categoryName =
    locale === "en"
      ? (row.posts.categories?.name_en ?? null)
      : (row.posts.categories?.name_es ?? null);

  return renderBrandedOgImage({
    locale,
    title: row.seo_title || row.title,
    excerpt: row.seo_description || row.excerpt,
    category: categoryName,
    metaLine: `${authorName} · ${readingLabel}`,
    logoDataUri,
    fonts,
  });
}
