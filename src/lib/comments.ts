import type { SupabaseClient } from "@supabase/supabase-js";
import type { CommentRow, CommentStatus } from "./comments-tree";

export const COMMENT_COLUMNS =
  "id, post_id, author_id, parent_id, depth, author_name, body, status, edited_at, created_at";

export async function fetchComments(
  supabase: SupabaseClient,
  postId: string
): Promise<CommentRow[]> {
  const { data, error } = await supabase
    .from("comments_public")
    .select(COMMENT_COLUMNS)
    .eq("post_id", postId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data ?? []) as CommentRow[];
}

export async function fetchCommentsByIds(
  supabase: SupabaseClient,
  ids: string[]
): Promise<CommentRow[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("comments")
    .select(COMMENT_COLUMNS)
    .in("id", ids);

  if (error) throw error;
  return (data ?? []) as CommentRow[];
}

export async function fetchModerationComments(
  supabase: SupabaseClient,
  status: CommentStatus,
  limit = 50
): Promise<CommentRow[]> {
  const { data, error } = await supabase
    .from("comments")
    .select(COMMENT_COLUMNS)
    .eq("status", status)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []) as CommentRow[];
}

export async function fetchPostTitles(
  supabase: SupabaseClient,
  locale: string
): Promise<Record<string, string>> {
  const { data, error } = await supabase
    .from("post_translations")
    .select("post_id, title")
    .eq("locale", locale);

  if (error) throw error;
  const titles: Record<string, string> = {};
  for (const row of data ?? []) titles[row.post_id] = row.title;
  return titles;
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
