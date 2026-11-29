import { describe, expect, it, vi } from "vitest";
import { fetchSiteBranding, resolveBrandingUrls } from "./branding";

describe("resolveBrandingUrls", () => {
  it("resuelve URLs públicas cuando existen rutas y baseUrl", () => {
    const result = resolveBrandingUrls(
      {
        logo_path: "media/2026/11/logo-1",
        favicon_path: "media/2026/11/fav-1",
      },
      "https://example.supabase.co"
    );

    expect(result.logoPath).toBe("media/2026/11/logo-1");
    expect(result.faviconPath).toBe("media/2026/11/fav-1");
    expect(result.logoUrl).toBe(
      "https://example.supabase.co/storage/v1/object/public/media/media/2026/11/logo-1-400.webp"
    );
    expect(result.faviconUrl).toBe(
      "https://example.supabase.co/storage/v1/object/public/media/media/2026/11/fav-1-400.webp"
    );
  });

  it("devuelve valores nulos si no hay registro", () => {
    const result = resolveBrandingUrls(null, "https://example.supabase.co");
    expect(result).toEqual({
      logoPath: null,
      faviconPath: null,
      logoUrl: null,
      faviconUrl: null,
      socials: {
        instagram: null,
        youtube: null,
        whatsapp: null,
        facebook: null,
        spotify: null,
      },
    });
  });
});

describe("fetchSiteBranding", () => {
  it("devuelve branding vacío si la consulta falla", async () => {
    const mockSupabase = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn(async () => ({
              data: null,
              error: { message: "relation does not exist" },
            })),
          })),
        })),
      })),
    };

    const result = await fetchSiteBranding(
      mockSupabase as never,
      "https://example.supabase.co"
    );
    expect(result.logoUrl).toBeNull();
    expect(result.faviconUrl).toBeNull();
  });
});
