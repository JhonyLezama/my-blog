import { beforeEach, describe, expect, it, vi } from "vitest";

const { insert, update, single, getUser, revalidatePath, from } = vi.hoisted(() => ({
  insert: vi.fn(),
  update: vi.fn(),
  single: vi.fn(),
  getUser: vi.fn(),
  revalidatePath: vi.fn(),
  from: vi.fn(),
}));

vi.mock("./supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser },
    from,
    insert,
    update,
  }),
}));

beforeEach(() => {
  from.mockImplementation(() => ({
    select: () => ({
      eq: () => ({
        order: async () => ({ data: [], error: null }),
        maybeSingle: async () => ({ data: { author_id: "otro-usuario" }, error: null }),
      }),
    }),
    insert,
    update,
  }));
});
vi.mock("next/cache", () => ({ revalidatePath }));

import { addComment, editComment, reportComment } from "../app/[locale]/blog/[slug]/actions";

const COMMENT_ID = "11111111-1111-4111-8111-111111111111";
const POST_ID = "33333333-3333-4333-8333-333333333333";

describe("addComment", () => {
  it("inserta con el nombre de Google y rechaza texto vacío", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1", user_metadata: { name: "Ana" } } } });
    insert.mockReturnValue({ select: () => ({ single }) });
    single.mockResolvedValue({ data: { id: "c1" }, error: null });

    const ok = await addComment({ postId: POST_ID, body: "  Hola  " });
    expect(ok).toEqual({ ok: true, id: "c1" });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ author_name: "Ana", body: "Hola" }));

    expect((await addComment({ postId: POST_ID, body: "   " })).ok).toBe(false);
  });

  it("no traduce un duplicado de inserción como reporte duplicado", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1", user_metadata: { name: "Ana" } } } });
    insert.mockReturnValue({ select: () => ({ single }) });
    single.mockRejectedValueOnce({ code: "23505" });
    expect(await addComment({ postId: POST_ID, body: "Hola" }))
      .toEqual({ ok: false, error: "publishFailed" });
  });

  it("rechaza un postId no UUID antes de tocar la base de datos", async () => {
    insert.mockClear();
    expect(await addComment({ postId: "no-uuid", body: "Hola" }))
      .toEqual({ ok: false, error: "invalidId" });
    expect(insert).not.toHaveBeenCalled();
  });

  it("busca el padre en la vista pública para conservar los marcadores de moderación", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1", user_metadata: { name: "Ana" } } } });
    from.mockImplementation((table) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data:
              table === "comments_public"
                ? { id: COMMENT_ID, parent_id: null, depth: 1 }
                : null,
            error: null,
          }),
        }),
      }),
      insert,
      update,
    }));
    insert.mockReturnValue({ select: () => ({ single }) });
    single.mockResolvedValue({ data: { id: "c2" }, error: null });

    const result = await addComment({ postId: POST_ID, parentId: COMMENT_ID, body: "Hola" });

    expect(result.ok).toBe(true);
    expect(from).toHaveBeenCalledWith("comments_public");
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ parent_id: COMMENT_ID, depth: 2 })
    );
  });
});

describe("editComment", () => {
  it("rechaza un commentId no UUID antes de actualizar", async () => {
    expect(await editComment({ commentId: "no-uuid", body: "Nuevo" }))
      .toEqual({ ok: false, error: "invalidId" });
    expect(update).not.toHaveBeenCalled();
  });

  it("devuelve error concreto cuando la BD rechaza la ventana de 15 min", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    const eq = vi.fn().mockResolvedValue({ error: { message: "Edit window expired" } });
    update.mockReturnValue({ eq });
    const result = await editComment({ commentId: COMMENT_ID, body: "Nuevo" });
    expect(update).toHaveBeenCalledWith({ body: "Nuevo" });
    expect(result).toEqual({ ok: false, error: "editExpired" });
  });
});

describe("reportComment", () => {
  it("rechaza el reporte propio antes de insertar, sin depender de un mensaje de RLS", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    from.mockImplementation((table) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: table === "comments_public" ? { author_id: "u1" } : null,
            error: null,
          }),
        }),
      }),
      insert,
      update,
    }));
    insert.mockClear();

    expect(await reportComment({ commentId: COMMENT_ID, reason: "spam" }))
      .toEqual({ ok: false, error: "ownReport" });
    expect(insert).not.toHaveBeenCalled();
  });

  it("traduce el duplicado y el reporte propio a mensajes concretos", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    insert.mockReturnValue({ select: () => ({ single }) });
    single.mockRejectedValueOnce({ code: "23505" });
    expect(await reportComment({ commentId: COMMENT_ID, reason: "spam" }))
      .toEqual({ ok: false, error: "alreadyReported" });

    single.mockRejectedValueOnce({ message: "No puedes reportar tu propio comentario" });
    expect(await reportComment({ commentId: COMMENT_ID, reason: "abuse" }))
      .toEqual({ ok: false, error: "ownReport" });
  });

  it("devuelve un código de sesión cuando el lector no está autenticado", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    expect(await reportComment({ commentId: COMMENT_ID, reason: "spam" }))
      .toEqual({ ok: false, error: "signInRequired" });
  });
});
