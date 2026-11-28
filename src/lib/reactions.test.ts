import { describe, expect, it, vi } from "vitest";
import {
  applyLocalReaction,
  fetchReactionCounts,
  fetchViewerReactions,
} from "./reactions";

const COMMENT = "11111111-1111-4111-8111-111111111111";
const POST = "33333333-3333-4333-8333-333333333333";

describe("applyLocalReaction", () => {
  it("añade la reacción al instante", () => {
    expect(applyLocalReaction(2, false)).toEqual({ count: 3, active: true });
  });

  it("quita la reacción y nunca deja el conteo en negativo", () => {
    expect(applyLocalReaction(3, true)).toEqual({ count: 2, active: false });
    expect(applyLocalReaction(0, true)).toEqual({ count: 0, active: false });
  });
});

describe("fetchReactionCounts", () => {
  it("devuelve los conteos indexados por comentario", async () => {
    const eq = vi.fn().mockResolvedValue({
      data: [{ comment_id: COMMENT, count: 2 }],
      error: null,
    });
    const from = vi.fn(() => ({ select: () => ({ eq }) }));

    const counts = await fetchReactionCounts({ from } as never, POST);

    expect(from).toHaveBeenCalledWith("comment_reaction_counts");
    expect(counts).toEqual({ [COMMENT]: 2 });
  });

  it("devuelve un objeto vacío si la vista aún no existe", async () => {
    const eq = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: { code: "42P01", message: "missing view" } })
      .mockResolvedValueOnce({ data: [], error: null });
    const from = vi.fn(() => ({ select: () => ({ eq }) }));

    expect(await fetchReactionCounts({ from } as never, POST)).toEqual({});
    expect(eq).toHaveBeenCalledTimes(2);
  });
});

describe("fetchViewerReactions", () => {
  it("devuelve los ids que el usuario ya reaccionó", async () => {
    const getUser = vi.fn().mockResolvedValue({ data: { user: { id: "u1" } } });
    const eq = vi.fn().mockResolvedValue({
      data: [{ comment_id: COMMENT }],
      error: null,
    });
    const from = vi.fn(() => ({ select: () => ({ eq }) }));

    expect(await fetchViewerReactions({ from, auth: { getUser } } as never)).toEqual([COMMENT]);
    expect(eq).toHaveBeenCalledWith("user_id", "u1");
  });

  it("devuelve vacío sin sesión", async () => {
    const getUser = vi.fn().mockResolvedValue({ data: { user: null } });
    const from = vi.fn();

    expect(await fetchViewerReactions({ from, auth: { getUser } } as never)).toEqual([]);
    expect(from).not.toHaveBeenCalled();
  });
});
