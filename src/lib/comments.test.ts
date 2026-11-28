import { describe, expect, it, vi } from "vitest";

const { from } = vi.hoisted(() => ({ from: vi.fn() }));

import {
  COMMENT_COLUMNS,
  fetchComments,
  fetchCommentsByIds,
  fetchModerationComments,
} from "./comments";

describe("COMMENT_COLUMNS", () => {
  it("pide el avatar al hilo público para que pueda mostrarse", () => {
    expect(COMMENT_COLUMNS).toContain("author_avatar_url");
  });
});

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

const MISSING_COLUMN = { code: "42703", message: "column author_avatar_url does not exist" };

describe("degradado sin la migración de avatar", () => {
  it("reintenta el hilo sin la columna y devuelve avatar nulo", async () => {
    const order = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: MISSING_COLUMN })
      .mockResolvedValueOnce({ data: [{ id: "c1" }], error: null });
    const select = vi.fn((_columns: string) => ({ eq: () => ({ order }) }));
    from.mockReturnValue({ select });

    const rows = await fetchComments({ from } as never, "post-1");

    expect(select.mock.calls[1][0]).not.toContain("author_avatar_url");
    expect(rows[0].author_avatar_url).toBeNull();
  });

  it("reintenta el panel sin la columna y devuelve avatar nulo", async () => {
    const limit = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: MISSING_COLUMN })
      .mockResolvedValueOnce({ data: [{ id: "c2" }], error: null });
    const select = vi.fn((_columns: string) => ({ eq: () => ({ order: () => ({ limit }) }) }));
    from.mockReturnValue({ select });

    const rows = await fetchModerationComments({ from } as never, "visible");

    expect(select.mock.calls[1][0]).not.toContain("author_avatar_url");
    expect(rows[0].author_avatar_url).toBeNull();
  });

  it("reintenta la búsqueda por ids sin la columna y devuelve avatar nulo", async () => {
    const inIds = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: MISSING_COLUMN })
      .mockResolvedValueOnce({ data: [{ id: "c3" }], error: null });
    const select = vi.fn((_columns: string) => ({ in: inIds }));
    from.mockReturnValue({ select });

    const rows = await fetchCommentsByIds({ from } as never, ["c3"]);

    expect(select.mock.calls[1][0]).not.toContain("author_avatar_url");
    expect(rows[0].author_avatar_url).toBeNull();
  });
});
