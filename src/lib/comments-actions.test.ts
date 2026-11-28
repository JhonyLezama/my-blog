import { describe, expect, it, vi } from "vitest";

const { insert, update, single, getUser, revalidatePath } = vi.hoisted(() => ({
  insert: vi.fn(),
  update: vi.fn(),
  single: vi.fn(),
  getUser: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("./supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser },
    from: () => ({
      select: () => ({ eq: () => ({ order: async () => ({ data: [], error: null }) }) }),
      insert,
      update,
    }),
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath }));

import { addComment, editComment, reportComment } from "../app/[locale]/blog/[slug]/actions";

const COMMENT_ID = "11111111-1111-4111-8111-111111111111";

describe("addComment", () => {
  it("inserta con el nombre de Google y rechaza texto vacío", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1", user_metadata: { name: "Ana" } } } });
    insert.mockReturnValue({ select: () => ({ single }) });
    single.mockResolvedValue({ data: { id: "c1" }, error: null });

    const ok = await addComment({ postId: "p1", body: "  Hola  " });
    expect(ok).toEqual({ ok: true, id: "c1" });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ author_name: "Ana", body: "Hola" }));

    expect((await addComment({ postId: "p1", body: "   " })).ok).toBe(false);
  });
});

describe("editComment", () => {
  it("devuelve error concreto cuando la BD rechaza la ventana de 15 min", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    const eq = vi.fn().mockResolvedValue({ error: { message: "Edit window expired" } });
    update.mockReturnValue({ eq });
    const result = await editComment({ commentId: "c1", body: "Nuevo" });
    expect(result).toEqual({ ok: false, error: "Ya no puedes editar este comentario." });
  });
});

describe("reportComment", () => {
  it("traduce el duplicado y el reporte propio a mensajes concretos", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    insert.mockReturnValue({ select: () => ({ single }) });
    single.mockRejectedValueOnce({ code: "23505" });
    expect(await reportComment({ commentId: COMMENT_ID, reason: "spam" }))
      .toEqual({ ok: false, error: "Ya reportaste este comentario." });

    single.mockRejectedValueOnce({ message: "No puedes reportar tu propio comentario" });
    expect(await reportComment({ commentId: COMMENT_ID, reason: "abuse" }))
      .toEqual({ ok: false, error: "No puedes reportar tu propio comentario." });
  });
});
