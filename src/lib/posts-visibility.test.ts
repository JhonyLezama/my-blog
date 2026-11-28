import { describe, it, expect } from "vitest";
import {
  isPubliclyVisible,
  filterVisiblePosts,
  publicVisibilityQuery,
} from "./posts-visibility";

const now = new Date("2026-11-27T12:00:00Z");

describe("isPubliclyVisible", () => {
  it("muestra publicados cuya fecha ya pasó", () => {
    expect(
      isPubliclyVisible({ status: "published", publishedAt: "2026-11-01T00:00:00Z" }, now)
    ).toBe(true);
  });

  it("oculta programados cuya fecha es futura", () => {
    expect(
      isPubliclyVisible({ status: "scheduled", publishedAt: "2026-12-01T00:00:00Z" }, now)
    ).toBe(false);
  });

  it("muestra programados cuando llega su fecha", () => {
    expect(
      isPubliclyVisible({ status: "scheduled", publishedAt: "2026-11-27T11:00:00Z" }, now)
    ).toBe(true);
  });

  it("oculta borradores, archivados y sin fecha", () => {
    expect(
      isPubliclyVisible({ status: "draft", publishedAt: "2026-11-01T00:00:00Z" }, now)
    ).toBe(false);
    expect(
      isPubliclyVisible({ status: "archived", publishedAt: "2026-11-01T00:00:00Z" }, now)
    ).toBe(false);
    expect(isPubliclyVisible({ status: "published", publishedAt: null }, now)).toBe(false);
  });
});

describe("filterVisiblePosts", () => {
  it("filtra una lista completa", () => {
    const rows = [
      { status: "published", publishedAt: "2026-11-01T00:00:00Z" },
      { status: "scheduled", publishedAt: "2026-12-01T00:00:00Z" },
      { status: "draft", publishedAt: "2026-11-01T00:00:00Z" },
    ];
    expect(filterVisiblePosts(rows, now)).toHaveLength(1);
  });
});

describe("publicVisibilityQuery", () => {
  it("devuelve los estados públicos y el instante actual en ISO", () => {
    expect(publicVisibilityQuery(now)).toEqual({
      statuses: ["published", "scheduled"],
      until: "2026-11-27T12:00:00.000Z",
      orderBy: "posts(published_at)",
    });
  });

  it("ordena por la fecha del post embebido con sintaxis PostgREST válida", () => {
    expect(publicVisibilityQuery(now).orderBy).toBe("posts(published_at)");
  });
});
