import { describe, expect, it } from "vitest";
import {
  buildCommentTree,
  effectiveParent,
  isEditable,
  canReport,
  visibleControls,
  visibleCommentCount,
  commentStatusLabelKey,
  type CommentRow,
} from "./comments-tree";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const POST = "33333333-3333-4333-8333-333333333333";

function row(id: string, parentId: string | null, depth: number, overrides: Partial<CommentRow> = {}): CommentRow {
  return {
    id, post_id: POST, author_id: A, parent_id: parentId, depth,
    author_name: "Lector", body: "Texto", status: "visible",
    edited_at: null, created_at: "2026-11-28T12:00:00.000Z", ...overrides,
  };
}

describe("effectiveParent", () => {
  it("sin padre da nivel 1", () => {
    expect(effectiveParent(null)).toEqual({ parentId: null, depth: 1 });
  });
  it("padre de nivel 3 se aplana al abuelo", () => {
    expect(effectiveParent({ id: B, parent_id: A, depth: 3 })).toEqual({ parentId: A, depth: 3 });
  });
});

describe("buildCommentTree", () => {
  it("conserva los hijos de un comentario eliminado", () => {
    const rows = [row(A, null, 1, { status: "deleted" }), row(B, A, 2)];
    const tree = buildCommentTree(rows);
    expect(tree).toHaveLength(1);
    expect(tree[0].status).toBe("deleted");
    expect(tree[0].children[0].id).toBe(B);
  });

  it("ordena por created_at ascendente dentro de cada nivel", () => {
    const tree = buildCommentTree([
      row(B, null, 1, { created_at: "2026-11-28T13:00:00.000Z" }),
      row(A, null, 1, { created_at: "2026-11-28T12:00:00.000Z" }),
    ]);
    expect(tree.map((n) => n.id)).toEqual([A, B]);
  });
});

describe("isEditable", () => {
  it("permite a los 14:59 y deniega a los 15:01", () => {
    const comment = row(A, null, 1);
    const t0 = new Date("2026-11-28T12:00:00.000Z");
    expect(isEditable(comment, A, new Date(t0.getTime() + 14 * 60_000 + 59_000))).toBe(true);
    expect(isEditable(comment, A, new Date(t0.getTime() + 15 * 60_000 + 1_000))).toBe(false);
  });
  it("deniega a otro usuario y a comentarios no visibles", () => {
    expect(isEditable(row(A, null, 1), B, new Date("2026-11-28T12:01:00.000Z"))).toBe(false);
    expect(isEditable(row(A, null, 1, { status: "hidden" }), A, new Date("2026-11-28T12:01:00.000Z"))).toBe(false);
  });
});

describe("canReport", () => {
  it("impide reportar el propio comentario y permite el ajeno", () => {
    expect(canReport(row(A, null, 1), A)).toBe(false);
    expect(canReport(row(A, null, 1), B)).toBe(true);
    expect(canReport(row(A, null, 1), null)).toBe(false);
  });
});

describe("visibleControls", () => {
  it("al anónimo no le muestra ningún control", () => {
    expect(visibleControls(null, row(A, null, 1), new Date("2026-11-28T12:01:00.000Z")))
      .toEqual({ reply: false, edit: false, report: false });
  });
  it("al autor dentro de ventana le muestra editar y reportar no propio", () => {
    expect(visibleControls(A, row(A, null, 1), new Date("2026-11-28T12:01:00.000Z")))
      .toEqual({ reply: true, edit: true, report: false });
  });
});

describe("commentStatusLabelKey", () => {
  it("devuelve la clave i18n de cada estado", () => {
    expect(commentStatusLabelKey("hidden")).toBe("hiddenMarker");
    expect(commentStatusLabelKey("deleted")).toBe("deletedMarker");
  });
});

describe("visibleCommentCount", () => {
  it("cuenta solo los comentarios visibles, no los marcadores de moderación", () => {
    const rows = [
      row(A, null, 1),
      row(B, A, 2, { status: "hidden" }),
      row("44444444-4444-4444-8444-444444444444", null, 1, { status: "deleted" }),
    ];
    expect(visibleCommentCount(rows)).toBe(1);
  });
});
