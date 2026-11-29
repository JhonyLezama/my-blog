import type { SupabaseClient } from "@supabase/supabase-js";

export interface AuthorProfile {
  id: string;
  name: string;
  avatarUrl: string | null;
  bio: string | null;
  title: string | null;
}

export async function fetchAuthorProfile(
  supabase: SupabaseClient,
  authorId?: string | null
): Promise<AuthorProfile | null> {
  if (!authorId) return null;

  try {
    const { data } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url, bio, title")
      .eq("id", authorId)
      .maybeSingle();

    if (!data) return null;

    return {
      id: data.id,
      name: data.display_name || "Aliento",
      avatarUrl: data.avatar_url || null,
      bio: data.bio || null,
      title: data.title || null,
    };
  } catch {
    return null;
  }
}
