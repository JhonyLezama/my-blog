"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface UpdateBrandingInput {
  logoPath: string | null;
  faviconPath: string | null;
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

    const { error } = await supabase.from("site_settings").upsert({
      id: "default",
      logo_path: input.logoPath,
      favicon_path: input.faviconPath,
      updated_at: new Date().toISOString(),
    });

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
