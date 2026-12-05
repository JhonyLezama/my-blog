import { describe, expect, it } from "vitest";
import {
  inlineContentToTagHtml,
  tagHtmlToInlineContent,
  translateArticleDraft,
  type BatchTranslator,
} from "./blocknote-translator";

describe("inlineContentToTagHtml & tagHtmlToInlineContent", () => {
  it("preserva negritas, cursivas, enlaces, colores y entidades HTML", () => {
    const nodes = [
      { type: "text", text: "Lee 2 < 3 y " },
      { type: "text", text: "descansa", styles: { bold: true, textColor: "olive" } },
      { type: "text", text: " en " },
      {
        type: "link",
        href: "https://aliento.blog/es",
        content: [{ type: "text", text: "esta guía", styles: { italic: true } }],
      },
    ];

    const serialized = inlineContentToTagHtml(nodes);
    expect(serialized.html).toBe(
      'Lee 2 &lt; 3 y <b><span data-s="0">descansa</span></b> en <a data-l="0"><i>esta guía</i></a>'
    );

    const restored = tagHtmlToInlineContent(
      'Read 2 &lt; 3 and <b><span data-s="0">rest</span></b> in <a data-l="0"><i>this guide</i></a>',
      serialized
    );

    expect(restored).toEqual([
      { type: "text", text: "Read 2 < 3 and " },
      { type: "text", text: "rest", styles: { bold: true, textColor: "olive" } },
      { type: "text", text: " in " },
      {
        type: "link",
        href: "https://aliento.blog/es",
        content: [{ type: "text", text: "this guide", styles: { italic: true } }],
      },
    ]);
  });
});

describe("translateArticleDraft", () => {
  it("mantiene intactas URLs de imágenes/vídeos y traduce solo contenido textual y bloques propios", async () => {
    const dict: Record<string, string> = {
      "Paz en la tormenta": "Peace in the storm",
      "Una reflexión para hoy": "A reflection for today",
      "Paz SEO": "Peace SEO",
      "Descripción SEO": "SEO description",
      "Juan 14:27": "John 14:27",
      "Mi paz os dejo": "My peace I leave with you",
      "Consulta a tu médico": "Consult your doctor",
      "Video de prueba": "Test video",
      "Foto de amanecer": "Sunrise photo",
      "Amanecer": "Sunrise",
      "Texto con <b>fe</b> y <a data-l=\"0\">esperanza</a>":
        "Text with <b>faith</b> and <a data-l=\"0\">hope</a>",
      "Elemento hijo": "Child item",
    };

    const fakeTranslator: BatchTranslator = async (texts) =>
      texts.map((text) => dict[text] ?? text);

    const translated = await translateArticleDraft(
      {
        title: "Paz en la tormenta",
        excerpt: "Una reflexión para hoy",
        seoTitle: "Paz SEO",
        seoDescription: "Descripción SEO",
        contentJson: [
          {
            id: "b1",
            type: "paragraph",
            content: [
              { type: "text", text: "Texto con " },
              { type: "text", text: "fe", styles: { bold: true } },
              { type: "text", text: " y " },
              {
                type: "link",
                href: "https://ejemplo.com/esperanza",
                content: [{ type: "text", text: "esperanza" }],
              },
            ],
            children: [
              {
                id: "b1-child",
                type: "bulletListItem",
                content: [{ type: "text", text: "Elemento hijo" }],
              },
            ],
          },
          {
            id: "b2",
            type: "image",
            props: {
              url: "https://abc.supabase.co/storage/v1/object/public/media/foto-800.webp",
              name: "Amanecer",
              caption: "Foto de amanecer",
              showPreview: true,
            },
          },
          {
            id: "b3",
            type: "verse",
            props: { reference: "Juan 14:27", text: "Mi paz os dejo" },
          },
          {
            id: "b4",
            type: "health",
            props: { text: "Consulta a tu médico" },
          },
          {
            id: "b5",
            type: "video",
            props: { url: "https://youtu.be/abc123", caption: "Video de prueba" },
          },
          {
            id: "b6",
            type: "codeBlock",
            props: { language: "ts" },
            content: [{ type: "text", text: "const paz = true;" }],
          },
        ],
      },
      {
        sourceLocale: "es",
        targetLocale: "en",
        translator: fakeTranslator,
      }
    );

    expect(translated.title).toBe("Peace in the storm");
    expect(translated.slug).toBe("peace-in-the-storm");
    expect(translated.excerpt).toBe("A reflection for today");
    expect(translated.seoTitle).toBe("Peace SEO");
    expect(translated.seoDescription).toBe("SEO description");

    expect(translated.contentJson[0]).toMatchObject({
      id: "b1",
      type: "paragraph",
      content: [
        { type: "text", text: "Text with " },
        { type: "text", text: "faith", styles: { bold: true } },
        { type: "text", text: " and " },
        {
          type: "link",
          href: "https://ejemplo.com/esperanza",
          content: [{ type: "text", text: "hope" }],
        },
      ],
      children: [
        {
          id: "b1-child",
          type: "bulletListItem",
          content: [{ type: "text", text: "Child item" }],
        },
      ],
    });

    expect(translated.contentJson[1]).toMatchObject({
      id: "b2",
      type: "image",
      props: {
        url: "https://abc.supabase.co/storage/v1/object/public/media/foto-800.webp",
        name: "Sunrise",
        caption: "Sunrise photo",
      },
    });
    expect(translated.contentJson[2]).toMatchObject({
      type: "verse",
      props: { reference: "John 14:27", text: "My peace I leave with you" },
    });
    expect(translated.contentJson[3]).toMatchObject({
      type: "health",
      props: { text: "Consult your doctor" },
    });
    expect(translated.contentJson[4]).toMatchObject({
      type: "video",
      props: { url: "https://youtu.be/abc123", caption: "Test video" },
    });
    // El bloque de código permanece intacto sin traducirse
    expect(translated.contentJson[5]).toMatchObject({
      type: "codeBlock",
      content: [{ type: "text", text: "const paz = true;" }],
    });
  });

  it("no traduce nombres de archivo de imagen usados como alt", async () => {
    const fakeTranslator: BatchTranslator = async (texts) =>
      texts.map((t) => `TR:${t}`);

    const translated = await translateArticleDraft(
      {
        title: "Mi post",
        contentJson: [
          {
            type: "image",
            props: {
              url: "https://example.com/a.webp",
              name: "IMG_2026.jpg",
              caption: "",
            },
          },
        ],
      },
      { sourceLocale: "es", targetLocale: "en", translator: fakeTranslator }
    );

    expect(translated.contentJson[0].props).toMatchObject({
      name: "IMG_2026.jpg",
      caption: "",
    });
  });
});
