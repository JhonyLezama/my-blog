"use server";

import { revalidatePath } from "next/cache";
import { requireAdminPage } from "../../../../lib/admin";
import { commentIdSchema } from "../../../../lib/comments-validation";
import type { ActionResult } from "../../blog/[slug]/actions";

export async function setCommentStatus(input: {
  locale: string;
  commentId: string;
  status: "visible" | "hidden" | "deleted";
}): Promise<ActionResult> {
  try {
    const parsedCommentId = commentIdSchema.safeParse(input.commentId);
    if (!parsedCommentId.success) return { ok: false, error: "invalidId" };
    const supabase = await requireAdminPage(input.locale);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "sessionExpired" };

    const now = new Date().toISOString();
    const cleared = {
      hidden_at: null,
      hidden_by: null,
      deleted_at: null,
      deleted_by: null,
    };
    const patch =
      input.status === "visible"
        ? { status: input.status, ...cleared }
        : input.status === "hidden"
          ? { ...cleared, status: input.status, hidden_at: now, hidden_by: user.id }
          : { ...cleared, status: input.status, deleted_at: now, deleted_by: user.id };

    const { error } = await supabase
      .from("comments")
      .update(patch)
      .eq("id", parsedCommentId.data);

    if (error) return { ok: false, error: "updateFailed" };
    revalidatePath(`/${input.locale}/admin/comments`);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch {
    return { ok: false, error: "updateFailed" };
  }
}

export async function resolveReports(input: {
  locale: string;
  commentId: string;
}): Promise<ActionResult> {
  try {
    const parsedCommentId = commentIdSchema.safeParse(input.commentId);
    if (!parsedCommentId.success) return { ok: false, error: "invalidId" };
    const supabase = await requireAdminPage(input.locale);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "sessionExpired" };

    const { error } = await supabase
      .from("comment_reports")
      .update({
        status: "resolved",
        resolved_by: user.id,
        resolved_at: new Date().toISOString(),
      })
      .eq("comment_id", parsedCommentId.data)
      .eq("status", "open");

    if (error) return { ok: false, error: "resolveFailed" };
    revalidatePath(`/${input.locale}/admin/comments`);
    return { ok: true };
  } catch {
    return { ok: false, error: "resolveFailed" };
  }
}
