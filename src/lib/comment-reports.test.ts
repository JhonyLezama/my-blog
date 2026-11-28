import { describe, expect, it } from "vitest";
import { groupReportsByComment, type CommentReportRow } from "./comment-reports";

const C1 = "11111111-1111-4111-8111-111111111111";
const C2 = "22222222-2222-4222-8222-222222222222";

function report(commentId: string, reason: CommentReportRow["reason"]): CommentReportRow {
  return {
    id: `${commentId}-${reason}`,
    comment_id: commentId,
    reason,
    details: null,
    created_at: "2026-11-28T12:00:00.000Z",
  };
}

describe("groupReportsByComment", () => {
  it("agrupa por comentario y conserva el orden de aparición", () => {
    const groups = groupReportsByComment([
      report(C1, "spam"),
      report(C2, "abuse"),
      report(C1, "offtopic"),
    ]);

    expect(groups).toHaveLength(2);
    expect(groups[0]).toEqual({
      commentId: C1,
      count: 2,
      reasons: ["spam", "offtopic"],
    });
    expect(groups[1]).toEqual({ commentId: C2, count: 1, reasons: ["abuse"] });
  });

  it("devuelve una lista vacía sin reportes", () => {
    expect(groupReportsByComment([])).toEqual([]);
  });
});
