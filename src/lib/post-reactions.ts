import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

export const postReactionKinds = ["amen", "helped"] as const;
export type PostReactionKind = (typeof postReactionKinds)[number];

export interface PostReactionCounts {
  amen: number;
  helped: number;
}

export const postReactionSchema = z.object({
  postId: z.string().uuid(),
  kind: z.enum(postReactionKinds),
});

interface ReactionCountRow {
  kind: string;
  count: number;
}

interface ViewerReactionRow {
  kind: string;
}

export function emptyPostReactionCounts(): PostReactionCounts {
  return { amen: 0, helped: 0 };
}

export function isPostReactionKind(value: string): value is PostReactionKind {
  return (postReactionKinds as readonly string[]).includes(value);
}

export async function fetchPostReactionCounts(
  supabase: SupabaseClient,
  postId: string
): Promise<PostReactionCounts> {
  const query = () =>
    supabase
      .from("post_reaction_counts")
      .select("kind, count")
      .eq("post_id", postId);

  let { data, error } = await query();
  // La vista recién creada puede no estar todavía en la caché de PostgREST.
  if (error?.code === "42P01") {
    ({ data, error } = await query());
  }
  if (error) throw error;

  const counts = emptyPostReactionCounts();
  for (const row of (data ?? []) as ReactionCountRow[]) {
    if (isPostReactionKind(row.kind)) {
      counts[row.kind] = Number(row.count) || 0;
    }
  }
  return counts;
}

export async function fetchViewerPostReactions(
  supabase: SupabaseClient,
  postId: string
): Promise<PostReactionKind[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("post_reactions")
    .select("kind")
    .eq("post_id", postId)
    .eq("user_id", user.id);
  if (error) return [];

  return ((data ?? []) as ViewerReactionRow[])
    .map((row) => row.kind)
    .filter(isPostReactionKind);
}
