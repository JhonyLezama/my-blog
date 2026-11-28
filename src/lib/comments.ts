import type { SupabaseClient } from "@supabase/supabase-js";
import type { CommentRow } from "./comments-tree";

export const COMMENT_COLUMNS =
  "id, post_id, author_id, parent_id, depth, author_name, body, status, edited_at, created_at";

export async function fetchComments(
  supabase: SupabaseClient,
  postId: string
): Promise<CommentRow[]> {
  const { data, error } = await supabase
    .from("comments")
    .select(COMMENT_COLUMNS)
    .eq("post_id", postId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data ?? []) as CommentRow[];
}

export async function getCommentViewer(
  supabase: SupabaseClient
): Promise<{ id: string; name: string } | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  return {
    id: user.id,
    name: user.user_metadata?.name ?? user.email?.split("@")[0] ?? "Lector",
  };
}
