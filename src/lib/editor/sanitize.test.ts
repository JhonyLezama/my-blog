import { describe, it, expect } from "vitest";
import { sanitizeArticleHtml, videoEmbedUrl } from "./sanitize";

describe("sanitizeArticleHtml", () => {
  it("elimina scripts y atributos de evento", () => {
    const html = '<p onclick="alert(1)">Hola</p><script>alert(2)</script>';
    const out = sanitizeArticleHtml(html);
    expect(out).not.toContain("script");
    expect(out).not.toContain("onclick");
    expect(out).toContain("Hola");
  });

  it("rechaza enlaces javascript: y añade rel a los externos", () => {
    const out = sanitizeArticleHtml(
      '<a href="javascript:alert(1)">malo</a><a href="https://example.com">bien</a>'
    );
    expect(out).not.toContain("javascript:");
    expect(out).toContain("noopener");
  });

  it("conserva las clases de los bloques propios", () => {
    const out = sanitizeArticleHtml('<aside class="prose-verse">Versículo</aside>');
    expect(out).toContain('class="prose-verse"');
  });

  it("solo permite iframes de los hosts de vídeo aprobados", () => {
    const good = '<iframe src="https://www.youtube-nocookie.com/embed/abc"></iframe>';
    const bad = '<iframe src="https://evil.example/embed"></iframe>';
    expect(sanitizeArticleHtml(good)).toContain("youtube-nocookie");
    expect(sanitizeArticleHtml(bad)).not.toContain("evil.example");
  });
});

describe("videoEmbedUrl", () => {
  it("acepta YouTube watch, youtu.be e inserta nocookie", () => {
    expect(videoEmbedUrl("https://www.youtube.com/watch?v=abc123")).toBe(
      "https://www.youtube-nocookie.com/embed/abc123"
    );
    expect(videoEmbedUrl("https://youtu.be/abc123")).toBe(
      "https://www.youtube-nocookie.com/embed/abc123"
    );
  });

  it("acepta Vimeo", () => {
    expect(videoEmbedUrl("https://vimeo.com/123456")).toBe(
      "https://player.vimeo.com/video/123456"
    );
  });

  it("rechaza host desconocido y URLs sin identificador", () => {
    expect(videoEmbedUrl("https://evil.example/video/1")).toBeNull();
    expect(videoEmbedUrl("https://www.youtube.com/watch")).toBeNull();
    expect(videoEmbedUrl("no es una url")).toBeNull();
  });
});
