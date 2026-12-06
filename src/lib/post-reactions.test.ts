import { describe, expect, it, vi } from "vitest";
import {
  fetchPostReactionCounts,
  fetchViewerPostReactions,
} from "./post-reactions";

const POST = "33333333-3333-4333-8333-333333333333";

describe("fetchPostReactionCounts", () => {
  it("devuelve amén y me ayudó con cero por defecto", async () => {
    const eq = vi.fn().mockResolvedValue({
      data: [{ kind: "amen", count: 4 }],
      error: null,
    });
    const from = vi.fn(() => ({ select: () => ({ eq }) }));

    const counts = await fetchPostReactionCounts({ from } as never, POST);

    expect(from).toHaveBeenCalledWith("post_reaction_counts");
    expect(counts).toEqual({ amen: 4, helped: 0 });
  });

  it("ignora tipos desconocidos que lleguen de la vista", async () => {
    const eq = vi.fn().mockResolvedValue({
      data: [
        { kind: "amen", count: 2 },
        { kind: "otro", count: 99 },
      ],
      error: null,
    });
    const from = vi.fn(() => ({ select: () => ({ eq }) }));

    expect(await fetchPostReactionCounts({ from } as never, POST)).toEqual({
      amen: 2,
      helped: 0,
    });
  });

  it("reintenta si la vista aún no está en la caché de PostgREST", async () => {
    const eq = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: { code: "42P01", message: "missing view" } })
      .mockResolvedValueOnce({ data: [], error: null });
    const from = vi.fn(() => ({ select: () => ({ eq }) }));

    expect(await fetchPostReactionCounts({ from } as never, POST)).toEqual({
      amen: 0,
      helped: 0,
    });
    expect(eq).toHaveBeenCalledTimes(2);
  });
});

describe("fetchViewerPostReactions", () => {
  it("devuelve los tipos que el usuario ya marcó", async () => {
    const getUser = vi.fn().mockResolvedValue({ data: { user: { id: "u1" } } });
    const eq = vi.fn(() => ({
      eq: vi.fn().mockResolvedValue({
        data: [{ kind: "amen" }, { kind: "helped" }],
        error: null,
      }),
    }));
    const from = vi.fn(() => ({ select: () => ({ eq }) }));

    expect(
      await fetchViewerPostReactions({ from, auth: { getUser } } as never, POST)
    ).toEqual(["amen", "helped"]);
    expect(from).toHaveBeenCalledWith("post_reactions");
  });

  it("devuelve vacío sin sesión", async () => {
    const getUser = vi.fn().mockResolvedValue({ data: { user: null } });
    const from = vi.fn();

    expect(
      await fetchViewerPostReactions({ from, auth: { getUser } } as never, POST)
    ).toEqual([]);
    expect(from).not.toHaveBeenCalled();
  });
});
