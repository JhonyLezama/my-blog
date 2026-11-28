import type { SupabaseClient } from "@supabase/supabase-js";

interface ReactionCountRow {
  comment_id: string;
  count: number;
}

export interface LocalReaction {
  count: number;
  active: boolean;
}

export function applyLocalReaction(count: number, active: boolean): LocalReaction {
  return {
    count: Math.max(0, active ? count - 1 : count + 1),
    active: !active,
  };
}

export async function fetchReactionCounts(
  supabase: SupabaseClient,
  postId: string
): Promise<Record<string, number>> {
  const query = () =>
    supabase
      .from("comment_reaction_counts")
      .select("comment_id, count")
      .eq("post_id", postId);

  let { data, error } = await query();
  // La vista recién creada puede no estar todavía en la caché de PostgREST.
  if (error?.code === "42P01") {
    ({ data, error } = await query());
  }
  if (error) throw error;

  const counts: Record<string, number> = {};
  for (const row of (data ?? []) as ReactionCountRow[]) {
    counts[row.comment_id] = Number(row.count) || 0;
  }
  return counts;
}

export async function fetchViewerReactions(
  supabase: SupabaseClient
): Promise<string[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("comment_reactions")
    .select("comment_id")
    .eq("user_id", user.id);
  if (error) return [];

  return (data ?? []).map((row) => (row as ReactionCountRow).comment_id);
}
