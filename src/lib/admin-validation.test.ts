import { describe, it, expect } from "vitest";
import { articleInputSchema } from "./admin-validation";

const valid = {
  categoryId: null,
  status: "draft" as const,
  scheduledFor: null,
  translations: [
    {
      locale: "es" as const,
      title: "Un artículo de prueba",
      slug: "un-articulo-de-prueba",
      excerpt: "Resumen",
      contentJson: {},
      contentHtml: "<p>Contenido</p>",
      readingMinutes: 1,
      isPublished: false,
    },
  ],
};

describe("articleInputSchema", () => {
  it("acepta un borrador válido", () => {
    expect(articleInputSchema.safeParse(valid).success).toBe(true);
  });

  it("rechaza títulos demasiado cortos", () => {
    const result = articleInputSchema.safeParse({
      ...valid,
      translations: [{ ...valid.translations[0], title: "x" }],
    });
    expect(result.success).toBe(false);
  });

  it("rechaza slugs con caracteres inválidos", () => {
    const result = articleInputSchema.safeParse({
      ...valid,
      translations: [{ ...valid.translations[0], slug: "Mi Slug!" }],
    });
    expect(result.success).toBe(false);
  });

  it("rechaza estados desconocidos", () => {
    expect(articleInputSchema.safeParse({ ...valid, status: "borrador" }).success).toBe(false);
  });

  it("exige fecha si el estado es programado", () => {
    const result = articleInputSchema.safeParse({
      ...valid,
      status: "scheduled",
      scheduledFor: null,
    });
    expect(result.success).toBe(false);
  });
});
