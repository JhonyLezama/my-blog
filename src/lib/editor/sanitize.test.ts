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

  it("conserva la referencia del bloque Versículo exportado por el editor", () => {
    const out = sanitizeArticleHtml(
      '<aside class="prose-verse"><p>Porque Dios amó al mundo</p><cite>Juan 3:16</cite></aside>'
    );
    expect(out).toContain('class="prose-verse"');
    expect(out).toContain("<cite>Juan 3:16</cite>");
  });

  it("conserva el texto del bloque Aviso de salud exportado por el editor", () => {
    const out = sanitizeArticleHtml(
      '<aside class="prose-health"><p>Consulta a tu médico</p></aside>'
    );
    expect(out).toContain('class="prose-health"');
    expect(out).toContain("Consulta a tu médico");
  });

  it("conserva el vídeo y su pie exportados por el editor", () => {
    const out = sanitizeArticleHtml(
      '<figure class="prose-video"><iframe src="https://www.youtube-nocookie.com/embed/abc123" title="Vídeo" loading="lazy" allowfullscreen></iframe><figcaption>Mi testimonio</figcaption></figure>'
    );
    expect(out).toContain('class="prose-video"');
    expect(out).toContain("youtube-nocookie.com/embed/abc123");
    expect(out).toContain("Mi testimonio");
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
