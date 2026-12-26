"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/slug";

type CategoryInput = {
  nameEs: string;
  nameEn: string;
  slug: string;
  icon: string;
};

type ActionResult =
  | { ok: true }
  | { ok: false; error: string };

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("No autenticado");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.role !== "admin") throw new Error("No autorizado");

  return { supabase };
}

function normalizeInput(input: CategoryInput): CategoryInput {
  const nameEs = input.nameEs.trim();
  const nameEn = input.nameEn.trim();
  const slug = slugify(input.slug.trim() || nameEs);
  const icon = input.icon.trim().toLowerCase();
  return { nameEs, nameEn, slug, icon };
}

function validateInput(input: CategoryInput): string | null {
  if (input.nameEs.length < 2) return "El nombre en español es obligatorio.";
  if (input.nameEn.length < 2) return "El nombre en inglés es obligatorio.";
  if (input.slug.length < 2) return "El slug es obligatorio.";
  return null;
}

function revalidate() {
  for (const locale of ["es", "en"]) {
    revalidatePath(`/${locale}`);
    revalidatePath(`/${locale}/admin/categories`);
    revalidatePath(`/${locale}/admin/articles`);
  }
}

export async function createCategory(input: CategoryInput): Promise<ActionResult> {
  try {
    const { supabase } = await requireAdmin();
    const data = normalizeInput(input);
    const errorMsg = validateInput(data);
    if (errorMsg) return { ok: false, error: errorMsg };

    const { error } = await supabase.from("categories").insert({
      slug: data.slug,
      name_es: data.nameEs,
      name_en: data.nameEn,
      icon: data.icon || null,
    });

    if (error) return { ok: false, error: error.message };
    revalidate();
    return { ok: true };
  } catch (caught) {
    return { ok: false, error: caught instanceof Error ? caught.message : "Error inesperado" };
  }
}

export async function updateCategory(id: string, input: CategoryInput): Promise<ActionResult> {
  try {
    if (!id) return { ok: false, error: "ID no válido" };
    const { supabase } = await requireAdmin();
    const data = normalizeInput(input);
    const errorMsg = validateInput(data);
    if (errorMsg) return { ok: false, error: errorMsg };

    const { error } = await supabase
      .from("categories")
      .update({
        slug: data.slug,
        name_es: data.nameEs,
        name_en: data.nameEn,
        icon: data.icon || null,
      })
      .eq("id", id);

    if (error) return { ok: false, error: error.message };
    revalidate();
    return { ok: true };
  } catch (caught) {
    return { ok: false, error: caught instanceof Error ? caught.message : "Error inesperado" };
  }
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  try {
    if (!id) return { ok: false, error: "ID no válido" };
    const { supabase } = await requireAdmin();
    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) return { ok: false, error: error.message };
    revalidate();
    return { ok: true };
  } catch (caught) {
    return { ok: false, error: caught instanceof Error ? caught.message : "Error inesperado" };
  }
}
