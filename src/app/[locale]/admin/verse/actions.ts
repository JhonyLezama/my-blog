"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface VerseInput {
  date: string;
  reference_es: string;
  text_es: string;
  reference_en?: string;
  text_en?: string;
}

export async function saveVerseAction(input: VerseInput) {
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

  const date = input.date || new Date().toISOString().slice(0, 10);

  const records = [
    {
      date,
      locale: "es",
      reference: input.reference_es.trim(),
      text: input.text_es.trim(),
    },
  ];

  if (input.reference_en?.trim() && input.text_en?.trim()) {
    records.push({
      date,
      locale: "en",
      reference: input.reference_en.trim(),
      text: input.text_en.trim(),
    });
  }

  const { error } = await supabase
    .from("verses")
    .upsert(records, { onConflict: "date,locale" });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}
