import { describe, expect, it } from "vitest";
import {
  firstArticleImageUrl,
  formatPostDate,
  postCardImageUrl,
} from "./post-cards";

describe("postCardImageUrl", () => {
  it("usa la variante 400 de la portada guardada en Storage", () => {
    expect(
      postCardImageUrl("https://x.supabase.co/", "media/2026/11/abc")
    ).toBe(
      "https://x.supabase.co/storage/v1/object/public/media/media/2026/11/abc-400.webp"
    );
  });

  it("usa la primera imagen del contenido si no hay portada", () => {
    const html = '<p>Texto</p><img src="https://x.supabase.co/media/abc-800.webp" alt="foto" />';
    expect(postCardImageUrl("https://x.supabase.co/", null, html)).toBe(
      "https://x.supabase.co/media/abc-400.webp"
    );
  });

  it("da prioridad a la portada sobre la imagen del contenido", () => {
    const html = '<img src="https://x.supabase.co/media/otra-800.webp" />';
    expect(postCardImageUrl("https://x.supabase.co/", "media/2026/11/abc", html)).toBe(
      "https://x.supabase.co/storage/v1/object/public/media/media/2026/11/abc-400.webp"
    );
  });

  it("devuelve null sin portada ni imagen en el contenido", () => {
    expect(postCardImageUrl("https://x.supabase.co/", null)).toBeNull();
    expect(postCardImageUrl("https://x.supabase.co/", null, "<p>Sin imagen</p>")).toBeNull();
    expect(postCardImageUrl(undefined, "media/2026/11/abc")).toBeNull();
  });
});

describe("firstArticleImageUrl", () => {
  it("toma el primer src válido y decodifica entidades", () => {
    const html =
      '<img src="data:image/png;base64,abc" /><img src="https://x.test/a?b=1&amp;c=2" />';
    expect(firstArticleImageUrl(html)).toBe("https://x.test/a?b=1&c=2");
  });

  it("ignora HTML sin imagen", () => {
    expect(firstArticleImageUrl(null)).toBeNull();
    expect(firstArticleImageUrl("<p>Hola</p>")).toBeNull();
  });
});

describe("formatPostDate", () => {
  const publishedAt = "2026-11-28T00:00:00Z";

  it("formatea la fecha según el idioma", () => {
    expect(formatPostDate("es", publishedAt)).toBe("28 nov 2026");
    expect(formatPostDate("en", publishedAt)).toBe("Nov 28, 2026");
  });

  it("devuelve null si no hay fecha válida", () => {
    expect(formatPostDate("es", null)).toBeNull();
    expect(formatPostDate("es", "no-es-una-fecha")).toBeNull();
  });
});
