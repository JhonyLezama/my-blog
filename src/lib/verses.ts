import type { SupabaseClient } from "@supabase/supabase-js";
import type { Locale } from "./i18n";

export interface VerseData {
  id?: string;
  date: string;
  locale: Locale;
  reference: string;
  text: string;
}

export const DEFAULT_VERSES: Record<Locale, { reference: string; text: string }> = {
  es: {
    reference: "Mateo 11:28",
    text: "Venid a mí todos los que estáis trabajados y cargados, y yo os haré descansar.",
  },
  en: {
    reference: "Matthew 11:28",
    text: "Come to me, all you who are weary and burdened, and I will give you rest.",
  },
};

export async function fetchVerseOfTheDay(
  supabase: SupabaseClient,
  locale: Locale,
  targetDate: string = new Date().toISOString().slice(0, 10)
): Promise<VerseData> {
  const fallback = DEFAULT_VERSES[locale] ?? DEFAULT_VERSES.es;

  try {
    const { data, error } = await supabase
      .from("verses")
      .select("id, date, locale, reference, text")
      .eq("locale", locale)
      .lte("date", targetDate)
      .order("date", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      return {
        date: targetDate,
        locale,
        reference: fallback.reference,
        text: fallback.text,
      };
    }

    return data as VerseData;
  } catch {
    return {
      date: targetDate,
      locale,
      reference: fallback.reference,
      text: fallback.text,
    };
  }
}
