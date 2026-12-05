import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  createClient,
  getUser,
  maybeSingleProfile,
  deletePost,
  eqDelete,
  revalidatePath,
  translateArticleDraftMock,
  upsertTranslation,
  selectTranslationsEq,
} = vi.hoisted(() => ({
  createClient: vi.fn(),
  getUser: vi.fn(),
  maybeSingleProfile: vi.fn(),
  deletePost: vi.fn(),
  eqDelete: vi.fn(),
  revalidatePath: vi.fn(),
  translateArticleDraftMock: vi.fn(),
  upsertTranslation: vi.fn(),
  selectTranslationsEq: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/translation/blocknote-translator", () => ({
  translateArticleDraft: translateArticleDraftMock,
}));

import {
  deleteArticle,
  translateArticleDraftAction,
  translateExistingArticleAction,
} from "../app/[locale]/admin/articles/actions";

const POST_ID = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  vi.clearAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: "admin-user" } } });
  maybeSingleProfile.mockResolvedValue({ data: { role: "admin" } });
  eqDelete.mockResolvedValue({ error: null });
  deletePost.mockReturnValue({ eq: eqDelete });
  upsertTranslation.mockResolvedValue({ error: null });
  selectTranslationsEq.mockResolvedValue({
    data: [
      {
        locale: "es",
        title: "Paz en la tormenta",
        slug: "paz-en-la-tormenta",
        excerpt: "Resumen",
        content_json: [{ type: "paragraph", content: [{ type: "text", text: "Hola" }] }],
        seo_title: null,
        seo_description: null,
        is_published: true,
      },
    ],
    error: null,
  });

  translateArticleDraftMock.mockResolvedValue({
    title: "Peace in the storm",
    slug: "peace-in-the-storm",
    excerpt: "Summary",
    seoTitle: "",
    seoDescription: "",
    contentJson: [{ type: "paragraph", content: [{ type: "text", text: "Hello" }] }],
  });

  createClient.mockResolvedValue({
    auth: { getUser },
    from: (table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: maybeSingleProfile,
            }),
          }),
        };
      }
      if (table === "posts") {
        return {
          delete: deletePost,
        };
      }
      if (table === "post_translations") {
        return {
          select: (columns: string) => ({
            eq: (col: string, val: string) => {
              if (columns === "slug, post_id") {
                return Promise.resolve({
                  data: [{ slug: "peace-in-the-storm", post_id: "other-post" }],
                });
              }
              return selectTranslationsEq(col, val);
            },
          }),
          upsert: upsertTranslation,
        };
      }
      return {};
    },
  });
});

describe("deleteArticle", () => {
  it("falla si el id está vacío o es inválido", async () => {
    const result = await deleteArticle("");
    expect(result).toEqual({ ok: false, error: "ID de artículo no válido" });
  });

  it("rechaza si el usuario no está autenticado", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    const result = await deleteArticle(POST_ID);
    expect(result.ok).toBe(false);
    expect(result.error).toBe("No autenticado");
  });

  it("rechaza si el usuario no tiene rol admin", async () => {
    maybeSingleProfile.mockResolvedValue({ data: { role: "reader" } });
    const result = await deleteArticle(POST_ID);
    expect(result.ok).toBe(false);
    expect(result.error).toBe("No autorizado");
  });

  it("elimina el post y revalida las rutas públicas si es admin", async () => {
    const result = await deleteArticle(POST_ID);
    expect(result).toEqual({ ok: true });
    expect(deletePost).toHaveBeenCalled();
    expect(eqDelete).toHaveBeenCalledWith("id", POST_ID);
    expect(revalidatePath).toHaveBeenCalledWith("/es");
    expect(revalidatePath).toHaveBeenCalledWith("/en");
    expect(revalidatePath).toHaveBeenCalledWith("/sitemap.xml");
  });
});

describe("translateArticleDraftAction", () => {
  it("traduce el borrador y genera un slug único para el idioma destino", async () => {
    const result = await translateArticleDraftAction({
      postId: POST_ID,
      sourceLocale: "es",
      targetLocale: "en",
      title: "Paz en la tormenta",
      contentJson: [{ type: "paragraph", content: [{ type: "text", text: "Hola" }] }],
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.translation.title).toBe("Peace in the storm");
      expect(result.translation.slug).toBe("peace-in-the-storm-2");
    }
  });

  it("rechaza si el título origen es muy corto", async () => {
    const result = await translateArticleDraftAction({
      sourceLocale: "es",
      targetLocale: "en",
      title: "Hi",
      contentJson: [],
    });

    expect(result.ok).toBe(false);
  });
});

describe("translateExistingArticleAction", () => {
  it("traduce un artículo guardado, genera HTML seguro y hace upsert en post_translations", async () => {
    const result = await translateExistingArticleAction({
      postId: POST_ID,
      sourceLocale: "es",
      targetLocale: "en",
    });

    expect(result).toEqual({
      ok: true,
      title: "Peace in the storm",
      slug: "peace-in-the-storm-2",
      locale: "en",
    });
    expect(upsertTranslation).toHaveBeenCalledWith(
      expect.objectContaining({
        post_id: POST_ID,
        locale: "en",
        title: "Peace in the storm",
        slug: "peace-in-the-storm-2",
        content_html: "<p>Hello</p>",
        is_published: true,
      }),
      { onConflict: "post_id,locale" }
    );
    expect(revalidatePath).toHaveBeenCalledWith("/en/blog/peace-in-the-storm-2");
  });
});
