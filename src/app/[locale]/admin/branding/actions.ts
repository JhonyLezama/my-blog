"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface UpdateBrandingInput {
  logoPath: string | null;
  faviconPath: string | null;
  socials?: {
    instagram?: string | null;
    youtube?: string | null;
    whatsapp?: string | null;
    facebook?: string | null;
    spotify?: string | null;
  };
}

export async function updateSiteBranding(input: UpdateBrandingInput) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { ok: false, error: "No autenticado" };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.role !== "admin") {
      return { ok: false, error: "No autorizado" };
    }

    const payload: Record<string, unknown> = {
      id: "default",
      logo_path: input.logoPath,
      favicon_path: input.faviconPath,
      updated_at: new Date().toISOString(),
    };

    if (input.socials) {
      payload.social_instagram = input.socials.instagram?.trim() || null;
      payload.social_youtube = input.socials.youtube?.trim() || null;
      payload.social_whatsapp = input.socials.whatsapp?.trim() || null;
      payload.social_facebook = input.socials.facebook?.trim() || null;
      payload.social_spotify = input.socials.spotify?.trim() || null;
    }

    const { error } = await supabase.from("site_settings").upsert(payload);

    if (error) {
      return { ok: false, error: error.message };
    }

    revalidatePath("/", "layout");
    revalidatePath("/[locale]", "layout");
    return { ok: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error inesperado";
    return { ok: false, error: message };
  }
}
