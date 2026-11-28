import { beforeEach, describe, expect, it, vi } from "vitest";

const { getUser, revalidatePath, from, insert, del } = vi.hoisted(() => ({
  getUser: vi.fn(),
  revalidatePath: vi.fn(),
  from: vi.fn(),
  insert: vi.fn(),
  del: vi.fn(),
}));

vi.mock("./supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser },
    from,
    insert,
    delete: del,
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath }));

import { toggleReaction } from "../app/[locale]/blog/[slug]/actions";

const COMMENT = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  vi.clearAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
  from.mockImplementation(() => ({
    select: () => ({
      eq: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: null, error: null }),
        }),
      }),
    }),
    insert,
    delete: del,
  }));
  insert.mockReturnValue({ error: null });
  del.mockReturnValue({ eq: () => ({ eq: async () => ({ error: null }) }) });
});

describe("toggleReaction", () => {
  it("inserta la reacción del usuario cuando no existe", async () => {
    expect(await toggleReaction({ commentId: COMMENT })).toEqual({ ok: true });
    expect(insert).toHaveBeenCalledWith({ comment_id: COMMENT, user_id: "u1" });
    expect(del).not.toHaveBeenCalled();
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("borra solo la reacción propia cuando ya existe", async () => {
    from.mockImplementation(() => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: { comment_id: COMMENT }, error: null }),
          }),
        }),
      }),
      insert,
      delete: del,
    }));

    expect(await toggleReaction({ commentId: COMMENT })).toEqual({ ok: true });
    expect(insert).not.toHaveBeenCalled();
    expect(del).toHaveBeenCalled();
  });

  it("rechaza un id inválido y exige sesión", async () => {
    expect(await toggleReaction({ commentId: "no-uuid" })).toEqual({
      ok: false,
      error: "invalidId",
    });
    getUser.mockResolvedValue({ data: { user: null } });
    expect(await toggleReaction({ commentId: COMMENT })).toEqual({
      ok: false,
      error: "signInRequired",
    });
    expect(insert).not.toHaveBeenCalled();
  });

  it("traduce el error de BD y trata el duplicado como éxito", async () => {
    insert.mockReturnValueOnce({ error: { message: "RLS rechazó la reacción" } });
    expect(await toggleReaction({ commentId: COMMENT })).toEqual({
      ok: false,
      error: "reactionFailed",
    });

    insert.mockReturnValueOnce({ error: { code: "23505", message: "duplicate" } });
    expect(await toggleReaction({ commentId: COMMENT })).toEqual({ ok: true });
  });
});
