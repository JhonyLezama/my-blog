export interface CommentReportRow {
  id: string;
  comment_id: string;
  reason: "spam" | "abuse" | "offtopic" | "other";
  details: string | null;
  created_at: string;
}

export interface ReportGroup {
  commentId: string;
  count: number;
  reasons: CommentReportRow["reason"][];
}

export function groupReportsByComment(rows: CommentReportRow[]): ReportGroup[] {
  const groups: ReportGroup[] = [];
  const byComment = new Map<string, ReportGroup>();

  for (const row of rows) {
    let group = byComment.get(row.comment_id);
    if (!group) {
      group = { commentId: row.comment_id, count: 0, reasons: [] };
      byComment.set(row.comment_id, group);
      groups.push(group);
    }
    group.count += 1;
    group.reasons.push(row.reason);
  }

  return groups;
}
