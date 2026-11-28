export type CommentStatus = "visible" | "hidden" | "deleted";

export interface CommentRow {
  id: string;
  post_id: string;
  author_id: string;
  parent_id: string | null;
  depth: number;
  author_name: string;
  author_avatar_url?: string | null;
  body: string;
  status: CommentStatus;
  edited_at: string | null;
  created_at: string;
}

export interface CommentNode extends CommentRow {
  children: CommentNode[];
}

const EDIT_WINDOW_MS = 15 * 60 * 1000;

export function effectiveParent(
  parent: Pick<CommentRow, "id" | "parent_id" | "depth"> | null
): { parentId: string | null; depth: 1 | 2 | 3 } {
  if (!parent) return { parentId: null, depth: 1 };
  if (parent.depth >= 3) return { parentId: parent.parent_id, depth: 3 };
  return { parentId: parent.id, depth: (parent.depth + 1) as 2 | 3 };
}

export function buildCommentTree(rows: CommentRow[]): CommentNode[] {
  const byId = new Map<string, CommentNode>();
  for (const row of rows) {
    byId.set(row.id, { ...row, children: [] });
  }

  const roots: CommentNode[] = [];
  for (const row of rows) {
    const node = byId.get(row.id)!;
    const parent = row.parent_id ? byId.get(row.parent_id) : undefined;
    if (parent && parent.id !== row.id) parent.children.push(node);
    else roots.push(node);
  }

  const sortNodes = (nodes: CommentNode[]): CommentNode[] => {
    nodes.sort((a, b) => a.created_at.localeCompare(b.created_at));
    for (const node of nodes) sortNodes(node.children);
    return nodes;
  };

  return sortNodes(roots);
}

export function isEditable(
  comment: Pick<CommentRow, "author_id" | "created_at" | "status">,
  viewerId: string | null,
  now: Date
): boolean {
  if (!viewerId || viewerId !== comment.author_id) return false;
  if (comment.status !== "visible") return false;
  return now.getTime() <= new Date(comment.created_at).getTime() + EDIT_WINDOW_MS;
}

export function canReport(
  comment: Pick<CommentRow, "author_id">,
  viewerId: string | null
): boolean {
  return Boolean(viewerId) && viewerId !== comment.author_id;
}

export function visibleControls(
  viewerId: string | null,
  comment: CommentRow,
  now: Date
): { reply: boolean; edit: boolean; report: boolean } {
  return {
    reply: Boolean(viewerId),
    edit: isEditable(comment, viewerId, now),
    report: canReport(comment, viewerId),
  };
}

export function visibleCommentCount(rows: CommentRow[]): number {
  return rows.filter((row) => row.status === "visible").length;
}

export function commentStatusLabelKey(status: CommentStatus): string {
  if (status === "hidden") return "hiddenMarker";
  if (status === "deleted") return "deletedMarker";
  return "visible";
}
