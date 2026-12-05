import { describe, expect, it, vi } from "vitest";
import { fetchRelatedPosts } from "./related-posts";

describe("fetchRelatedPosts", () => {
  it("recupera artículos de la misma categoría excluyendo el actual", async () => {
    const mockPost = {
      title: "Artículo Relacionado",
      slug: "articulo-relacionado",
      excerpt: "Resumen",
      content_html: "<p>Contenido</p>",
      reading_minutes: 3,
      posts: {
        id: "post-2",
        category_id: "cat-1",
        status: "published",
        published_at: "2026-11-20T00:00:00Z",
        cover_path: null,
        reading_minutes: 1,
        categories: { slug: "salud", name_es: "Salud", name_en: "Health" },
      },
    };

    const limit = vi.fn().mockResolvedValue({ data: [mockPost], error: null });
    const order = vi.fn(() => ({ limit }));
    const lte = vi.fn(() => ({ order }));
    const inFn = vi.fn(() => ({ lte }));
    const neq = vi.fn(() => ({ in: inFn }));
    const eqCategory = vi.fn(() => ({ neq }));
    const eqPublished = vi.fn(() => ({ eq: eqCategory }));
    const eqLocale = vi.fn(() => ({ eq: eqPublished }));
    const select = vi.fn(() => ({ eq: eqLocale }));
    const from = vi.fn(() => ({ select }));

    const supabase = { from } as never;

    const items = await fetchRelatedPosts(supabase, {
      locale: "es",
      currentPostId: "post-1",
      categoryId: "cat-1",
      limit: 1,
    });

    expect(items).toHaveLength(1);
    expect(items[0].id).toBe("post-2");
    expect(items[0].categoryName).toBe("Salud");
    expect(items[0].title).toBe("Artículo Relacionado");
    expect(items[0].readingMinutes).toBe(3);
  });
});
