import { describe, expect, it } from "vitest";
import { groupPostsByMonth } from "./posts-grouping";

describe("groupPostsByMonth", () => {
  it("groups posts by month/year preserving order", () => {
    const posts = [
      { id: "1", published_at: "2026-12-08T00:00:00.000Z" },
      { id: "2", published_at: "2026-12-05T00:00:00.000Z" },
      { id: "3", published_at: "2026-11-20T00:00:00.000Z" },
    ];

    const groups = groupPostsByMonth(posts, "es");

    expect(groups).toHaveLength(2);
    expect(groups[0].key).toBe("2026-12");
    expect(groups[0].label.toLowerCase()).toContain("diciembre");
    expect(groups[0].label).toContain("2026");
    expect(groups[0].items.map((p) => p.id)).toEqual(["1", "2"]);
    expect(groups[1].key).toBe("2026-11");
    expect(groups[1].items.map((p) => p.id)).toEqual(["3"]);
  });

  it("localizes labels in English", () => {
    const groups = groupPostsByMonth(
      [{ id: "1", published_at: "2026-12-08T00:00:00.000Z" }],
      "en"
    );
    expect(groups[0].label.toLowerCase()).toContain("december");
  });

  it("handles null/invalid dates with a fallback group", () => {
    const groups = groupPostsByMonth(
      [
        { id: "1", published_at: null },
        { id: "2", published_at: "not-a-date" },
      ],
      "es"
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe("unknown");
    expect(groups[0].label).toBe("Sin fecha");
    expect(groups[0].items).toHaveLength(2);
  });

  it("returns empty array for empty input", () => {
    expect(groupPostsByMonth([], "es")).toEqual([]);
  });
});
