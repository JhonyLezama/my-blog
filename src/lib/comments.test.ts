import { describe, expect, it, vi } from "vitest";

const { from } = vi.hoisted(() => ({ from: vi.fn() }));

import { fetchComments, fetchCommentsByIds } from "./comments";

describe("fetchComments", () => {
  it("lee el hilo desde la vista pública, no desde la tabla con el cuerpo sin enmascarar", async () => {
    const order = vi.fn().mockResolvedValue({ data: [], error: null });
    from.mockReturnValue({ select: () => ({ eq: () => ({ order }) }) });

    await fetchComments({ from } as never, "post-1");

    expect(from).toHaveBeenCalledWith("comments_public");
  });
});

describe("fetchCommentsByIds", () => {
  it("busca los comentarios reportados por id en la tabla de moderación", async () => {
    const inIds = vi.fn().mockResolvedValue({ data: [], error: null });
    from.mockReturnValue({ select: () => ({ in: inIds }) });

    await fetchCommentsByIds({ from } as never, ["c1", "c2"]);

    expect(from).toHaveBeenCalledWith("comments");
    expect(inIds).toHaveBeenCalledWith("id", ["c1", "c2"]);
  });
});
