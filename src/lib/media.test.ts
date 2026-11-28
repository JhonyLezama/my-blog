import { describe, it, expect } from "vitest";
import {
  VARIANTS,
  mediaBasePath,
  objectPath,
  buildVariantMap,
  publicUrl,
  mediaUrl,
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
