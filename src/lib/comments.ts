import type { SupabaseClient } from "@supabase/supabase-js";
import type { CommentRow, CommentStatus } from "./comments-tree";

const COMMENT_BASE_COLUMNS =
  "id, post_id, author_id, parent_id, depth, author_name, body, status, edited_at, created_at";
export const COMMENT_COLUMNS = `${COMMENT_BASE_COLUMNS}, author_avatar_url`;

type CommentQuery = (columns: string) => PromiseLike<{
  data: unknown[] | null;
  error: { code?: string; message: string } | null;
}>;

async function fetchWithAvatarFallback(query: CommentQuery): Promise<CommentRow[]> {
  const first = await query(COMMENT_COLUMNS);
  if (!first.error) return (first.data ?? []) as CommentRow[];
  if (first.error.code !== "42703") throw first.error;

  const fallback = await query(COMMENT_BASE_COLUMNS);
  if (fallback.error) throw fallback.error;
  return (fallback.data ?? []).map((row) => ({
    ...(row as CommentRow),
    author_avatar_url: null,
  }));
}

export async function fetchComments(
  supabase: SupabaseClient,
  postId: string
): Promise<CommentRow[]> {
  return fetchWithAvatarFallback((columns) =>
    supabase
      .from("comments_public")
      .select(columns)
      .eq("post_id", postId)
      .order("created_at", { ascending: true })
  );
}

export async function fetchCommentsByIds(
  supabase: SupabaseClient,
  ids: string[]
): Promise<CommentRow[]> {
  if (ids.length === 0) return [];
  return fetchWithAvatarFallback((columns) =>
    supabase.from("comments").select(columns).in("id", ids)
  );
}

export async function fetchModerationComments(
  supabase: SupabaseClient,
  status: CommentStatus,
  limit = 50
): Promise<CommentRow[]> {
  return fetchWithAvatarFallback((columns) =>
    supabase
      .from("comments")
      .select(columns)
      .eq("status", status)
      .order("created_at", { ascending: false })
      .limit(limit)
  );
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
