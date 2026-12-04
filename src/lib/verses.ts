import type { SupabaseClient } from "@supabase/supabase-js";
import type { Locale } from "./i18n";
import { createAdminClient } from "./supabase/admin";
import {
  ensureDailyVerseForDate,
  fetchVerseSettings,
  getDateInTimezone,
} from "./verse-sync";

export interface VerseData {
  id?: string;
  date: string;
  locale: Locale;
  reference: string;
  text: string;
  source?: "manual" | "auto";
  bible_id?: string | null;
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
  targetDate: string = getDateInTimezone()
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

/**
 * Obtiene el versículo exacto de hoy para la portada.
 * Si todavía no hay registro para la fecha actual y el modo automático está activo,
 * sincroniza una sola vez con API.Bible y lo guarda en `public.verses`.
 */
export async function resolveVerseOfTheDay(
  supabase: SupabaseClient,
  locale: Locale
): Promise<VerseData> {
  const settings = await fetchVerseSettings(supabase);
  const today = getDateInTimezone(settings.timezone);

  try {
    const { data: exactToday } = await supabase
      .from("verses")
      .select("id, date, locale, reference, text")
      .eq("locale", locale)
      .eq("date", today)
      .maybeSingle();

    if (exactToday) {
      return exactToday as VerseData;
    }

    if (
      settings.autoEnabled &&
      process.env.BIBLE_API_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
    ) {
      const adminClient = await createAdminClient();
      const syncResult = await ensureDailyVerseForDate({
        supabase: adminClient,
        date: today,
        settings,
      });

      const synced = syncResult.verses?.[locale];
      if (synced) {
        return {
          date: today,
          locale,
          reference: synced.reference,
          text: synced.text,
          source: "auto",
          bible_id: synced.bibleId,
        };
      }

      const { data: afterSync } = await supabase
        .from("verses")
        .select("id, date, locale, reference, text")
        .eq("locale", locale)
        .eq("date", today)
        .maybeSingle();

      if (afterSync) {
        return afterSync as VerseData;
      }
    }
  } catch {
    // Si falla el sync automático en vivo, degradar suavemente al último versículo guardado
  }

  return fetchVerseOfTheDay(supabase, locale, today);
}
