import { describe, expect, it, vi } from "vitest";
import { fetchModerationComments, fetchPostTitles } from "./comments";

const from = vi.fn();

vi.mock("./supabase/server", () => ({ createClient: vi.fn() }));

const supabase = {
  from,
} as never;

describe("fetchModerationComments", () => {
  it("filtra por estado y ordena por fecha descendente", async () => {
    const limit = vi.fn().mockResolvedValue({ data: [{ id: "c1" }], error: null });
    const order = vi.fn().mockReturnValue({ limit });
    const eq = vi.fn().mockReturnValue({ order });
    from.mockReturnValue({ select: () => ({ eq }) });

    const rows = await fetchModerationComments(supabase, "hidden", 50);
    expect(rows).toEqual([{ id: "c1" }]);
    expect(eq).toHaveBeenCalledWith("status", "hidden");
    expect(order).toHaveBeenCalledWith("created_at", { ascending: false });
    expect(limit).toHaveBeenCalledWith(50);
  });
});

describe("fetchPostTitles", () => {
  it("devuelve un mapa post_id -> título del idioma", async () => {
    const eq = vi.fn().mockResolvedValue({
      data: [
        { post_id: "p1", title: "Uno" },
        { post_id: "p2", title: "Dos" },
      ],
      error: null,
    });
    from.mockReturnValue({ select: () => ({ eq }) });

    expect(await fetchPostTitles(supabase, "es")).toEqual({ p1: "Uno", p2: "Dos" });
    expect(eq).toHaveBeenCalledWith("locale", "es");
  });
});
