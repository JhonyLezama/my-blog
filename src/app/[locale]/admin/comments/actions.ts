"use server";

import { revalidatePath } from "next/cache";
import { requireAdminPage } from "../../../../lib/admin";
import type { ActionResult } from "../../blog/[slug]/actions";

export async function setCommentStatus(input: {
  locale: string;
  commentId: string;
  status: "visible" | "hidden" | "deleted";
}): Promise<ActionResult> {
  try {
    const supabase = await requireAdminPage(input.locale);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Sesión caducada." };

    const now = new Date().toISOString();
    const patch =
      input.status === "visible"
        ? {
            status: input.status,
            hidden_at: null,
            hidden_by: null,
            deleted_at: null,
            deleted_by: null,
          }
        : input.status === "hidden"
          ? { status: input.status, hidden_at: now, hidden_by: user.id }
          : { status: input.status, deleted_at: now, deleted_by: user.id };

    const { error } = await supabase
      .from("comments")
      .update(patch)
      .eq("id", input.commentId);

    if (error) return { ok: false, error: "No se pudo actualizar el comentario." };
    revalidatePath(`/${input.locale}/admin/comments`);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch {
    return { ok: false, error: "No se pudo actualizar el comentario." };
  }
}

export async function resolveReports(input: {
  locale: string;
  commentId: string;
}): Promise<ActionResult> {
  try {
    const supabase = await requireAdminPage(input.locale);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Sesión caducada." };

    const { error } = await supabase
      .from("comment_reports")
      .update({
        status: "resolved",
        resolved_by: user.id,
        resolved_at: new Date().toISOString(),
      })
      .eq("comment_id", input.commentId)
      .eq("status", "open");

    if (error) return { ok: false, error: "No se pudieron resolver los reportes." };
    revalidatePath(`/${input.locale}/admin/comments`);
    return { ok: true };
  } catch {
    return { ok: false, error: "No se pudieron resolver los reportes." };
  }
}
