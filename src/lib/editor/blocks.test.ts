import { describe, it, expect } from "vitest";
import { customBlockToHtml } from "./blocks";

describe("customBlockToHtml", () => {
  it("renderiza un versículo con su referencia", () => {
    const html = customBlockToHtml({
      type: "verse",
      props: { reference: "Juan 3:16", text: "Porque Dios amó al mundo" },
    });
    expect(html).toContain('class="prose-verse"');
    expect(html).toContain("Juan 3:16");
    expect(html).toContain("Porque Dios amó al mundo");
  });

  it("renderiza un aviso de salud", () => {
    const html = customBlockToHtml({
      type: "health",
      props: { text: "Consulta a tu médico" },
    });
    expect(html).toContain('class="prose-health"');
    expect(html).toContain("Consulta a tu médico");
  });

  it("renderiza un vídeo válido con lazy loading", () => {
    const html = customBlockToHtml({
      type: "video",
      props: { url: "https://youtu.be/abc123", caption: "Mi testimonio" },
    });
    expect(html).toContain('class="prose-video"');
    expect(html).toContain("youtube-nocookie.com/embed/abc123");
    expect(html).toContain('loading="lazy"');
    expect(html).toContain("Mi testimonio");
  });

  it("devuelve null si el vídeo no es de un host permitido", () => {
    expect(
      customBlockToHtml({ type: "video", props: { url: "https://evil.example/v/1" } })
    ).toBeNull();
  });

  it("escapa HTML en el texto del bloque", () => {
    const html = customBlockToHtml({
      type: "health",
      props: { text: "<script>alert(1)</script>" },
    });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});
