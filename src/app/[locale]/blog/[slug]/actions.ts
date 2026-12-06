"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "../../../../lib/supabase/server";
import {
  commentBodySchema,
  commentIdSchema,
  commentReportSchema,
  postIdSchema,
} from "../../../../lib/comments-validation";
import { postReactionSchema } from "../../../../lib/post-reactions";
import { effectiveParent } from "../../../../lib/comments-tree";

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

interface ParentRow {
  id: string;
  parent_id: string | null;
  depth: number;
}

type DbContext = "add" | "edit" | "report" | "reaction";

function dbError(error: unknown, fallback: string, context: DbContext): ActionResult {
  const code = (error as { code?: string } | null)?.code;
  const message = (error as { message?: string } | null)?.message ?? "";

  if (context === "report") {
    if (code === "23505" || /duplicate/i.test(message)) {
      return { ok: false, error: "alreadyReported" };
    }
    if (/propio comentario|own comment/i.test(message)) {
      return { ok: false, error: "ownReport" };
    }
  }
  if (context === "edit" && /edit window/i.test(message)) {
    return { ok: false, error: "editExpired" };
  }
  return { ok: false, error: fallback };
}

export async function addComment(input: {
  postId: string;
  parentId?: string;
  body: string;
}): Promise<ActionResult> {
  try {
    const parsedPostId = postIdSchema.safeParse(input.postId);
    if (!parsedPostId.success) return { ok: false, error: "invalidId" };
    const body = commentBodySchema.parse(input.body);
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "signInRequired" };

    let parentId: string | null = null;
    let depth: 1 | 2 | 3 = 1;
    if (input.parentId) {
      const parsedParentId = commentIdSchema.safeParse(input.parentId);
      if (!parsedParentId.success) return { ok: false, error: "invalidId" };
      const { data: parent, error: parentError } = await supabase
        .from("comments_public")
        .select("id, parent_id, depth")
        .eq("id", parsedParentId.data)
        .maybeSingle();
      if (parentError || !parent) {
        return { ok: false, error: "parentNotFound" };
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
        post_id: parsedPostId.data,
        author_id: user.id,
        parent_id: parentId,
        depth,
        author_name: authorName,
        body,
      })
      .select("id")
      .single();

    if (error) return dbError(error, "publishFailed", "add");
    revalidatePath("/", "layout");
    return { ok: true, id: data?.id };
  } catch {
    return { ok: false, error: "publishFailed" };
  }
}

export async function editComment(input: {
  commentId: string;
  body: string;
}): Promise<ActionResult> {
  try {
    const parsedCommentId = commentIdSchema.safeParse(input.commentId);
    if (!parsedCommentId.success) return { ok: false, error: "invalidId" };
    const body = commentBodySchema.parse(input.body);
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "signInRequired" };

    const { error } = await supabase
      .from("comments")
      .update({ body })
      .eq("id", parsedCommentId.data);

    if (error) return dbError(error, "editFailed", "edit");
    revalidatePath("/", "layout");
    return { ok: true };
  } catch {
    return { ok: false, error: "editFailed" };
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
    if (!user) return { ok: false, error: "signInRequired" };

    const { data: comment } = await supabase
      .from("comments_public")
      .select("author_id")
      .eq("id", report.commentId)
      .maybeSingle();
    if (comment?.author_id === user.id) {
      return { ok: false, error: "ownReport" };
    }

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

    if (error) return dbError(error, "reportFailed", "report");
    revalidatePath("/", "layout");
    return { ok: true, id: data?.id };
  } catch (error) {
    return dbError(error, "reportFailed", "report");
  }
}

export async function toggleReaction(input: {
  commentId: string;
}): Promise<ActionResult> {
  try {
    const parsed = commentIdSchema.safeParse(input.commentId);
    if (!parsed.success) return { ok: false, error: "invalidId" };

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "signInRequired" };

    const { data: existing, error: lookupError } = await supabase
      .from("comment_reactions")
      .select("comment_id")
      .eq("comment_id", parsed.data)
      .eq("user_id", user.id)
      .maybeSingle();
    if (lookupError) return dbError(lookupError, "reactionFailed", "reaction");

    if (existing) {
      const { error } = await supabase
        .from("comment_reactions")
        .delete()
        .eq("comment_id", parsed.data)
        .eq("user_id", user.id);
      if (error) return dbError(error, "reactionFailed", "reaction");
    } else {
      const { error } = await supabase
        .from("comment_reactions")
        .insert({ comment_id: parsed.data, user_id: user.id });
      if (error) {
        // Doble clic o carrera: ya existe la reacción, el estado final es el mismo.
        if ((error as { code?: string } | null)?.code === "23505") return { ok: true };
        return dbError(error, "reactionFailed", "reaction");
      }
    }

    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    return dbError(error, "reactionFailed", "reaction");
  }
}

export async function togglePostReaction(input: {
  postId: string;
  kind: "amen" | "helped";
}): Promise<ActionResult> {
  try {
    const parsed = postReactionSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalidReaction" };

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "signInRequired" };

    const { postId, kind } = parsed.data;
    const { data: existing, error: lookupError } = await supabase
      .from("post_reactions")
      .select("kind")
      .eq("post_id", postId)
      .eq("user_id", user.id)
      .eq("kind", kind)
      .maybeSingle();
    if (lookupError) return dbError(lookupError, "reactionFailed", "reaction");

    if (existing) {
      const { error } = await supabase
        .from("post_reactions")
        .delete()
        .eq("post_id", postId)
        .eq("user_id", user.id)
        .eq("kind", kind);
      if (error) return dbError(error, "reactionFailed", "reaction");
    } else {
      const { error } = await supabase
        .from("post_reactions")
        .insert({ post_id: postId, user_id: user.id, kind });
      if (error) {
        // Doble clic o carrera: ya existe la reacción, el estado final es el mismo.
        if ((error as { code?: string } | null)?.code === "23505") return { ok: true };
        return dbError(error, "reactionFailed", "reaction");
      }
    }

    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    return dbError(error, "reactionFailed", "reaction");
  }
}
