import { describe, it, expect } from "vitest";
import { blocksToSafeHtml, customBlockToHtml } from "./blocks";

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

describe("blocksToSafeHtml", () => {
  it("convierte bloques estándar, imágenes, listas y bloques personalizados manteniendo el diseño", () => {
    const html = blocksToSafeHtml([
      {
        type: "heading",
        props: { level: 2 },
        content: [{ type: "text", text: "Subtítulo" }],
      },
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Texto " },
          { type: "text", text: "importante", styles: { bold: true } },
        ],
      },
      {
        type: "bulletListItem",
        content: [{ type: "text", text: "Primer punto" }],
      },
      {
        type: "bulletListItem",
        content: [{ type: "text", text: "Segundo punto" }],
      },
      {
        type: "image",
        props: {
          url: "https://abc.supabase.co/storage/v1/object/public/media/foto.webp",
          name: "Foto",
          caption: "Pie de imagen",
        },
      },
      {
        type: "verse",
        props: { reference: "John 3:16", text: "For God so loved the world" },
      },
    ]);

    expect(html).toContain("<h2>Subtítulo</h2>");
    expect(html).toContain("<p>Texto <strong>importante</strong></p>");
    expect(html).toContain("<ul><li>Primer punto</li><li>Segundo punto</li></ul>");
    expect(html).toContain(
      '<figure><img src="https://abc.supabase.co/storage/v1/object/public/media/foto.webp" alt="Pie de imagen" loading="lazy" /><figcaption>Pie de imagen</figcaption></figure>'
    );
    expect(html).toContain('<aside class="prose-verse">');
  });

  it("convierte una tabla con fila de encabezado y la envuelve para scroll", () => {
    const html = blocksToSafeHtml([
      {
        type: "table",
        content: {
          type: "tableContent",
          headerRows: 1,
          columnWidths: [null, null, null],
          rows: [
            {
              cells: [
                [{ type: "text", text: "Nombre", styles: {} }],
                [{ type: "text", text: "Rol", styles: {} }],
                [{ type: "text", text: "Nota", styles: {} }],
              ],
            },
            {
              cells: [
                [{ type: "text", text: "Ana", styles: {} }],
                [{ type: "text", text: "Admin", styles: {} }],
                [{ type: "text", text: "Activa", styles: {} }],
              ],
            },
          ],
        },
      },
    ]);

    expect(html).toContain('<div class="table-scroll">');
    expect(html).toContain("<thead><tr><th>Nombre</th><th>Rol</th><th>Nota</th></tr></thead>");
    expect(html).toContain("<tbody><tr><td>Ana</td><td>Admin</td><td>Activa</td></tr></tbody>");
    expect(html).toContain("</table></div>");
  });
});
