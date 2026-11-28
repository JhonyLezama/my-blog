"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "../../../../lib/supabase/server";
import { commentBodySchema, commentReportSchema } from "../../../../lib/comments-validation";
import { effectiveParent } from "../../../../lib/comments-tree";

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

interface ParentRow {
  id: string;
  parent_id: string | null;
  depth: number;
}

function dbError(error: unknown, fallback: string): ActionResult {
  const code = (error as { code?: string } | null)?.code;
  const message = (error as { message?: string } | null)?.message ?? "";

  if (code === "23505" || /duplicate/i.test(message)) {
    return { ok: false, error: "Ya reportaste este comentario." };
  }
  if (/propio comentario|own comment/i.test(message)) {
    return { ok: false, error: "No puedes reportar tu propio comentario." };
  }
  if (/edit window/i.test(message)) {
    return { ok: false, error: "Ya no puedes editar este comentario." };
  }
  return { ok: false, error: fallback };
}

export async function addComment(input: {
  postId: string;
  parentId?: string;
  body: string;
}): Promise<ActionResult> {
  try {
    const body = commentBodySchema.parse(input.body);
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Debes entrar con Google para comentar." };

    let parentId: string | null = null;
    let depth: 1 | 2 | 3 = 1;
    if (input.parentId) {
      const { data: parent, error: parentError } = await supabase
        .from("comments")
        .select("id, parent_id, depth")
        .eq("id", input.parentId)
        .maybeSingle();
      if (parentError || !parent) {
        return { ok: false, error: "No se encontró el comentario al que respondes." };
      }
      const normalized = effectiveParent(parent as ParentRow);
      parentId = normalized.parentId;
      depth = normalized.depth;
    }

    const authorName =
      user.user_metadata?.name ?? user.email?.split("@")[0] ?? "Lector";

    const { data, error } = await supabase
      .from("comments")
      .insert({
        post_id: input.postId,
        author_id: user.id,
        parent_id: parentId,
        depth,
        author_name: authorName,
        body,
      })
      .select("id")
      .single();

    if (error) return dbError(error, "No se pudo publicar el comentario.");
    revalidatePath("/", "layout");
    return { ok: true, id: data?.id };
  } catch {
    return { ok: false, error: "No se pudo publicar el comentario." };
  }
}

export async function editComment(input: {
  commentId: string;
  body: string;
}): Promise<ActionResult> {
  try {
    const body = commentBodySchema.parse(input.body);
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Debes entrar con Google para editar." };

    const { error } = await supabase
      .from("comments")
      .update({ body, edited_at: new Date().toISOString() })
      .eq("id", input.commentId);

    if (error) return dbError(error, "No se pudo editar el comentario.");
    revalidatePath("/", "layout");
    return { ok: true };
  } catch {
    return { ok: false, error: "No se pudo editar el comentario." };
  }
}

export async function reportComment(input: {
  commentId: string;
  reason: "spam" | "abuse" | "offtopic" | "other";
  details?: string;
}): Promise<ActionResult> {
  try {
    const report = commentReportSchema.parse(input);
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Debes entrar con Google para reportar." };

    const { data, error } = await supabase
      .from("comment_reports")
      .insert({
        comment_id: report.commentId,
        reporter_id: user.id,
        reason: report.reason,
        details: report.details ?? null,
      })
      .select("id")
      .single();

    if (error) return dbError(error, "No se pudo enviar el reporte.");
    revalidatePath("/", "layout");
    return { ok: true, id: data?.id };
  } catch (error) {
    return dbError(error, "No se pudo enviar el reporte.");
  }
}
