import { beforeEach, describe, expect, it, vi } from "vitest";

const { getUser, revalidatePath, from, insert, del, maybeSingle } = vi.hoisted(() => ({
  getUser: vi.fn(),
  revalidatePath: vi.fn(),
  from: vi.fn(),
  insert: vi.fn(),
  del: vi.fn(),
  maybeSingle: vi.fn(),
}));

vi.mock("./supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser },
    from,
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath }));

import { togglePostReaction } from "../app/[locale]/blog/[slug]/actions";

const POST = "33333333-3333-4333-8333-333333333333";

beforeEach(() => {
  vi.clearAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
  maybeSingle.mockResolvedValue({ data: null, error: null });
  from.mockImplementation(() => ({
    select: () => ({
      eq: () => ({
        eq: () => ({
          eq: () => ({ maybeSingle }),
        }),
      }),
    }),
    insert,
    delete: del,
  }));
  insert.mockReturnValue({ error: null });
  del.mockReturnValue({
    eq: () => ({
      eq: () => ({
        eq: async () => ({ error: null }),
      }),
    }),
  });
});

describe("togglePostReaction", () => {
  it("inserta la reacción del usuario cuando no existe", async () => {
    expect(await togglePostReaction({ postId: POST, kind: "amen" })).toEqual({ ok: true });
    expect(insert).toHaveBeenCalledWith({
      post_id: POST,
      user_id: "u1",
      kind: "amen",
    });
    expect(del).not.toHaveBeenCalled();
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("borra solo la reacción propia cuando ya existe", async () => {
    maybeSingle.mockResolvedValue({ data: { kind: "helped" }, error: null });

    expect(await togglePostReaction({ postId: POST, kind: "helped" })).toEqual({ ok: true });
    expect(insert).not.toHaveBeenCalled();
    expect(del).toHaveBeenCalled();
  });

  it("trata el duplicado como éxito para no romper el doble clic", async () => {
    insert.mockReturnValue({ error: { code: "23505", message: "duplicate" } });

    expect(await togglePostReaction({ postId: POST, kind: "amen" })).toEqual({ ok: true });
  });

  it("exige sesión", async () => {
    getUser.mockResolvedValue({ data: { user: null } });

    expect(await togglePostReaction({ postId: POST, kind: "amen" })).toEqual({
      ok: false,
      error: "signInRequired",
    });
    expect(insert).not.toHaveBeenCalled();
  });

  it("rechaza un artículo o tipo inválido", async () => {
    expect(await togglePostReaction({ postId: "no-uuid", kind: "amen" })).toEqual({
      ok: false,
      error: "invalidReaction",
    });
    expect(
      await togglePostReaction({ postId: POST, kind: "otro" as never })
    ).toEqual({ ok: false, error: "invalidReaction" });
  });
});
