import { requireAdminPage } from "../../../../lib/admin";
import { isLocale, type Locale } from "../../../../lib/i18n";
import {
  fetchModerationComments,
  fetchPostTitles,
} from "../../../../lib/comments";
import {
  groupReportsByComment,
  type CommentReportRow,
} from "../../../../lib/comment-reports";
import type { CommentRow, CommentStatus } from "../../../../lib/comments-tree";
import { CommentsAdmin } from "../../../../components/admin/comments-admin";

const STATUSES: CommentStatus[] = ["visible", "hidden", "deleted"];

export default async function AdminCommentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const supabase = await requireAdminPage(locale);

  const { status: rawStatus } = await searchParams;
  const status = STATUSES.includes(rawStatus as CommentStatus)
    ? (rawStatus as CommentStatus)
    : "visible";

  const [{ data: reportRows }, recent, allStatuses, titles] = await Promise.all([
    supabase
      .from("comment_reports")
      .select("id, comment_id, reason, details, created_at")
      .eq("status", "open")
      .order("created_at", { ascending: false }),
    fetchModerationComments(supabase, status),
    Promise.all(STATUSES.map((value) => fetchModerationComments(supabase, value, 200))),
    fetchPostTitles(supabase, locale),
  ]);

  const reportGroups = groupReportsByComment((reportRows ?? []) as CommentReportRow[]);
  const reportedIds = new Set(reportGroups.map((group) => group.commentId));
  const commentsById = new Map(allStatuses.flat().map((comment) => [comment.id, comment]));
  const reported = [...reportedIds]
    .map((id) => commentsById.get(id))
    .filter((comment): comment is CommentRow => Boolean(comment));

  return (
    <CommentsAdmin
      locale={locale as Locale}
      status={status}
      reports={reportGroups}
      reported={reported}
      comments={recent}
      titles={titles}
    />
  );
}
