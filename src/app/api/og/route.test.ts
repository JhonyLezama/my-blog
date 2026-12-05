import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";

const { mockFrom, mockCreateClient } = vi.hoisted(() => {
  const mockFrom = vi.fn();
  const mockCreateClient = vi.fn(async () => ({ from: mockFrom }));
  return { mockFrom, mockCreateClient };
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: mockCreateClient,
}));

import { GET } from "./route";

function makeQueryChain(result: { data: unknown; error?: unknown }) {
  const chain: Record<string, unknown> = {};
  chain.select = vi.fn(() => chain);
  chain.eq = vi.fn(() => chain);
  chain.in = vi.fn(() => chain);
  chain.lte = vi.fn(() => chain);
  chain.maybeSingle = vi.fn(async () => ({ data: result.data, error: result.error ?? null }));
  return chain;
}

function mockTables(options: {
  postRow?: unknown;
  brandingRow?: unknown;
  authorRow?: unknown;
}) {
  mockFrom.mockImplementation((table: string) => {
    if (table === "post_translations") {
      return makeQueryChain({ data: options.postRow ?? null });
    }
    if (table === "site_settings") {
      return makeQueryChain({ data: options.brandingRow ?? null });
    }
    if (table === "profiles") {
      return makeQueryChain({ data: options.authorRow ?? null });
    }
    return makeQueryChain({ data: null });
  });
}

describe("GET /api/og", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://test.supabase.co";
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("genera una imagen PNG 1200x630 de marca cuando no se pasa slug", async () => {
    mockTables({ brandingRow: null });
    globalThis.fetch = vi.fn(async () => new Response(null, { status: 404 })) as typeof fetch;

    const res = await GET(new Request("http://localhost/api/og?locale=es"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("image/png");

    const buf = Buffer.from(await res.arrayBuffer());
    const meta = await sharp(buf).metadata();
    expect(meta.format).toBe("png");
    expect(meta.width).toBe(1200);
    expect(meta.height).toBe(630);
  });

  it("devuelve 404 si el artículo no existe o no es público", async () => {
    mockTables({ postRow: null });

    const res = await GET(new Request("http://localhost/api/og?locale=es&slug=no-existe"));
    expect(res.status).toBe(404);
  });

  it("genera una tarjeta PNG con título + marca cuando el artículo no tiene imagen", async () => {
    mockTables({
      postRow: {
        title: "Esperanza en medio de la prueba",
        excerpt: "Un recordatorio diario de paz y descanso.",
        content_html: "<p>Contenido sin imágenes.</p>",
        seo_title: null,
        seo_description: null,
        og_image_path: null,
        reading_minutes: 4,
        posts: {
          status: "published",
          published_at: "2026-11-28T00:00:00Z",
          cover_path: null,
          author_id: "author-1",
          categories: { name_es: "Devocional", name_en: "Devotional" },
        },
      },
      authorRow: {
        id: "author-1",
        display_name: "Ana Pérez",
        avatar_url: null,
        bio: null,
        title: null,
      },
    });
    globalThis.fetch = vi.fn(async () => new Response(null, { status: 404 })) as typeof fetch;

    const res = await GET(
      new Request("http://localhost/api/og?locale=es&slug=esperanza-en-la-prueba")
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("image/png");

    const buf = Buffer.from(await res.arrayBuffer());
    const meta = await sharp(buf).metadata();
    expect(meta.format).toBe("png");
    expect(meta.width).toBe(1200);
    expect(meta.height).toBe(630);
  });

  it("toma la imagen del artículo y la convierte a JPEG 1200x630 para WhatsApp/Facebook", async () => {
    const sampleWebp = await sharp({
      create: {
        width: 800,
        height: 600,
        channels: 3,
        background: { r: 92, g: 107, b: 79 },
      },
    })
      .webp()
      .toBuffer();

    mockTables({
      postRow: {
        title: "Artículo con fotografía",
        excerpt: "Resumen",
        content_html:
          '<p>Texto</p><img src="https://test.supabase.co/storage/v1/object/public/media/media/2026/11/foto-800.webp" />',
        seo_title: null,
        seo_description: null,
        og_image_path: null,
        reading_minutes: 3,
        posts: {
          status: "published",
          published_at: "2026-11-28T00:00:00Z",
          cover_path: null,
          author_id: "author-1",
          categories: { name_es: "Salud", name_en: "Health" },
        },
      },
    });

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("-og.webp")) {
        return new Response(new Uint8Array(sampleWebp), {
          status: 200,
          headers: { "content-type": "image/webp" },
        });
      }
      return new Response(null, { status: 404 });
    });
    globalThis.fetch = fetchMock as typeof fetch;

    const res = await GET(
      new Request("http://localhost/api/og?locale=es&slug=articulo-con-foto")
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/jpeg");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://test.supabase.co/storage/v1/object/public/media/media/2026/11/foto-og.webp",
      expect.any(Object)
    );

    const buf = Buffer.from(await res.arrayBuffer());
    const meta = await sharp(buf).metadata();
    expect(meta.format).toBe("jpeg");
    expect(meta.width).toBe(1200);
    expect(meta.height).toBe(630);
  });

  it("cae a tarjeta generada si la imagen del artículo falla o es demasiado pequeña", async () => {
    const tinyPng = await sharp({
      create: {
        width: 32,
        height: 32,
        channels: 3,
        background: { r: 200, g: 100, b: 80 },
      },
    })
      .png()
      .toBuffer();

    mockTables({
      postRow: {
        title: "Artículo con icono pequeño",
        excerpt: "Fallback automático",
        content_html: '<img src="https://cdn.example.com/tiny-icon.png" />',
        seo_title: null,
        seo_description: null,
        og_image_path: null,
        reading_minutes: 2,
        posts: {
          status: "published",
          published_at: "2026-11-28T00:00:00Z",
          cover_path: null,
          author_id: "author-1",
          categories: null,
        },
      },
    });

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "https://cdn.example.com/tiny-icon.png") {
        return new Response(new Uint8Array(tinyPng), { status: 200 });
      }
      return new Response(null, { status: 404 });
    }) as typeof fetch;

    const res = await GET(
      new Request("http://localhost/api/og?locale=es&slug=icono-pequeno")
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("image/png");

    const buf = Buffer.from(await res.arrayBuffer());
    const meta = await sharp(buf).metadata();
    expect(meta.format).toBe("png");
    expect(meta.width).toBe(1200);
    expect(meta.height).toBe(630);
  });
});
