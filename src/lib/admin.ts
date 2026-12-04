import { notFound, redirect } from "next/navigation";
import { isLocale } from "./i18n";
import { createClient } from "./supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Guard de las páginas del panel: exige sesión de administrador. */
export async function requireAdminPage(locale: string): Promise<SupabaseClient> {
  if (!isLocale(locale)) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/auth/signin?next=/${locale}/admin/articles`);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.role !== "admin") redirect(`/${locale}?error=unauthorized`);

  return supabase;
}
