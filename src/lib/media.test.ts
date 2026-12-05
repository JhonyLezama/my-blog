import { describe, it, expect } from "vitest";
import {
  VARIANTS,
  mediaBasePath,
  objectPath,
  buildVariantMap,
  publicUrl,
  mediaUrl,
  audioObjectPath,
  resolveAudioUrl,
} from "./media";

describe("mediaBasePath", () => {
  it("organiza por año y mes en UTC", () => {
    expect(mediaBasePath(new Date("2026-11-27T23:00:00Z"), "abc-123")).toBe(
      "media/2026/11/abc-123"
    );
  });
});

describe("objectPath y buildVariantMap", () => {
  it("genera las cinco variantes WebP", () => {
    expect(VARIANTS).toEqual(["original", "400", "800", "1600", "og"]);
    expect(objectPath("media/2026/11/abc", "400")).toBe("media/2026/11/abc-400.webp");
    expect(buildVariantMap("abc")).toEqual({
      original: "abc-original.webp",
      "400": "abc-400.webp",
      "800": "abc-800.webp",
      "1600": "abc-1600.webp",
      og: "abc-og.webp",
    });
  });
});

describe("publicUrl", () => {
  it("antepone el bucket a la ruta guardada, que ya incluye media/", () => {
    expect(publicUrl("https://x.supabase.co/", "media/2026/11/abc-800.webp")).toBe(
      "https://x.supabase.co/storage/v1/object/public/media/media/2026/11/abc-800.webp"
    );
  });
});

describe("mediaUrl", () => {
  it("compone desde la ruta base sin duplicar el nombre de la variante", () => {
    expect(mediaUrl("https://x.supabase.co/", "media/2026/11/abc", "800")).toBe(
      "https://x.supabase.co/storage/v1/object/public/media/media/2026/11/abc-800.webp"
    );
  });
});

describe("audioObjectPath y resolveAudioUrl", () => {
  it("organiza el audio por año y mes en UTC", () => {
    expect(audioObjectPath(new Date("2026-12-04T20:00:00Z"), "abc-123", ".MP3")).toBe(
      "audio/2026/12/abc-123.mp3"
    );
  });

  it("resuelve URLs absolutas y rutas relativas al bucket media", () => {
    expect(resolveAudioUrl("https://x.supabase.co", null)).toBeNull();
    expect(resolveAudioUrl("https://x.supabase.co", "   ")).toBeNull();
    expect(
      resolveAudioUrl("https://x.supabase.co", "https://cdn.example.com/a.mp3")
    ).toBe("https://cdn.example.com/a.mp3");
    expect(
      resolveAudioUrl("https://x.supabase.co/", "audio/2026/12/abc-123.mp3")
    ).toBe(
      "https://x.supabase.co/storage/v1/object/public/media/audio/2026/12/abc-123.mp3"
    );
  });
});
