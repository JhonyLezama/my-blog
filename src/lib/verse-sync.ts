import type { SupabaseClient } from "@supabase/supabase-js";
import { pickDailyPassageForDate } from "./bible-books";
import {
  DEFAULT_BIBLE_IDS,
  fetchPassageFromApiBible,
  type ApiBiblePassage,
} from "./bible-api";
import type { Locale } from "./i18n";

export const DEFAULT_VERSE_TIMEZONE = "America/Lima";

export interface VerseAutomationSettings {
  autoEnabled: boolean;
  bibleIdEs: string;
  bibleIdEn: string;
  timezone: string;
}

export const DEFAULT_VERSE_SETTINGS: VerseAutomationSettings = {
  autoEnabled: true,
  bibleIdEs: DEFAULT_BIBLE_IDS.es,
  bibleIdEn: DEFAULT_BIBLE_IDS.en,
  timezone: DEFAULT_VERSE_TIMEZONE,
};

/**
 * Devuelve la fecha actual en formato `YYYY-MM-DD` para la zona horaria dada
 * (por defecto `America/Lima`, UTC-5 todo el año).
 */
export function getDateInTimezone(
  timezone: string = DEFAULT_VERSE_TIMEZONE,
  now: Date = new Date()
): string {
  try {
    const formatted = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) {
      return formatted;
    }
  } catch {
    // Zona horaria inválida: fallback a UTC-5 fijo
  }
  const utcMinus5 = new Date(now.getTime() - 5 * 60 * 60 * 1000);
  return utcMinus5.toISOString().slice(0, 10);
}

export async function fetchVerseSettings(
  supabase: SupabaseClient
): Promise<VerseAutomationSettings> {
  try {
    const { data, error } = await supabase
      .from("site_settings")
      .select("verse_auto_enabled, verse_bible_id_es, verse_bible_id_en, verse_timezone")
      .eq("id", "default")
      .maybeSingle();

    if (error || !data) {
      return DEFAULT_VERSE_SETTINGS;
    }

    const row = data as {
      verse_auto_enabled?: boolean | null;
      verse_bible_id_es?: string | null;
      verse_bible_id_en?: string | null;
      verse_timezone?: string | null;
    };

    return {
      autoEnabled: row.verse_auto_enabled ?? true,
      bibleIdEs: row.verse_bible_id_es?.trim() || DEFAULT_BIBLE_IDS.es,
      bibleIdEn: row.verse_bible_id_en?.trim() || DEFAULT_BIBLE_IDS.en,
      timezone: row.verse_timezone?.trim() || DEFAULT_VERSE_TIMEZONE,
    };
  } catch {
    return DEFAULT_VERSE_SETTINGS;
  }
}

export interface SyncDailyVerseResult {
  status: "synced" | "already_exists" | "disabled";
  date: string;
  passageId?: string;
  syncedLocales: Locale[];
  verses?: Partial<Record<Locale, ApiBiblePassage>>;
}

async function upsertVersesWithFallback(
  supabase: SupabaseClient,
  records: Array<{
    date: string;
    locale: Locale;
    reference: string;
    text: string;
    source: "auto" | "manual";
    bible_id: string;
  }>,
  ignoreDuplicates: boolean
): Promise<void> {
  const { error } = await supabase.from("verses").upsert(records, {
    onConflict: "date,locale",
    ignoreDuplicates,
  });

  if (!error) return;

  // Compatibilidad si la migración con columnas source/bible_id aún no se ejecutó
  if (/source|bible_id/i.test(error.message)) {
    const minimalRecords = records.map(({ date, locale, reference, text }) => ({
      date,
      locale,
      reference,
      text,
    }));
    const retry = await supabase.from("verses").upsert(minimalRecords, {
      onConflict: "date,locale",
      ignoreDuplicates,
    });
    if (retry.error) {
      throw new Error(retry.error.message);
    }
    return;
  }

  throw new Error(error.message);
}

/**
 * Consulta API.Bible y guarda el versículo automático del día en `public.verses`
 * únicamente para los idiomas que aún no tienen un versículo cargado en `date`.
 * Nunca sobrescribe un versículo manual existente salvo que `force` sea `true`.
 */
export async function ensureDailyVerseForDate(
  {
    supabase,
    date,
    force = false,
    settings,
  }: {
    supabase: SupabaseClient;
    date?: string;
    force?: boolean;
    settings?: VerseAutomationSettings;
  },
  fetchFn: typeof fetch = fetch
): Promise<SyncDailyVerseResult> {
  const effectiveSettings = settings ?? (await fetchVerseSettings(supabase));
  const targetDate = date ?? getDateInTimezone(effectiveSettings.timezone);

  const { data: existingRows, error: selectError } = await supabase
    .from("verses")
    .select("locale")
    .eq("date", targetDate);

  if (selectError) {
    throw new Error(selectError.message);
  }

  const existingLocales = new Set(
    ((existingRows ?? []) as Array<{ locale: string }>).map((r) => r.locale)
  );

  const localesToFetch: Locale[] = force
    ? ["es", "en"]
    : (["es", "en"] as const).filter((loc) => !existingLocales.has(loc));

  if (localesToFetch.length === 0) {
    return {
      status: "already_exists",
      date: targetDate,
      syncedLocales: [],
    };
  }

  if (!effectiveSettings.autoEnabled && !force) {
    return {
      status: "disabled",
      date: targetDate,
      syncedLocales: [],
    };
  }

  const passageId = pickDailyPassageForDate(targetDate);
  const fetchedEntries = await Promise.all(
    localesToFetch.map(async (locale) => {
      const bibleId =
        locale === "es" ? effectiveSettings.bibleIdEs : effectiveSettings.bibleIdEn;
      const passage = await fetchPassageFromApiBible({ bibleId, passageId }, fetchFn);
      return [locale, passage] as const;
    })
  );

  const versesByLocale: Partial<Record<Locale, ApiBiblePassage>> = {};
  const records = fetchedEntries.map(([locale, passage]) => {
    versesByLocale[locale] = passage;
    return {
      date: targetDate,
      locale,
      reference: passage.reference,
      text: passage.text,
      source: "auto" as const,
      bible_id: passage.bibleId,
    };
  });

  await upsertVersesWithFallback(supabase, records, !force);

  return {
    status: "synced",
    date: targetDate,
    passageId,
    syncedLocales: localesToFetch,
    verses: versesByLocale,
  };
}
