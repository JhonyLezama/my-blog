import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  createClient,
  getUser,
  maybeSingleProfile,
  deletePost,
  eqDelete,
  revalidatePath,
} = vi.hoisted(() => ({
  createClient: vi.fn(),
  getUser: vi.fn(),
  maybeSingleProfile: vi.fn(),
  deletePost: vi.fn(),
  eqDelete: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient }));
vi.mock("next/cache", () => ({ revalidatePath }));

import { deleteArticle } from "../app/[locale]/admin/articles/actions";

const POST_ID = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  getUser.mockResolvedValue({ data: { user: { id: "admin-user" } } });
  maybeSingleProfile.mockResolvedValue({ data: { role: "admin" } });
  eqDelete.mockResolvedValue({ error: null });
  deletePost.mockReturnValue({ eq: eqDelete });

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
