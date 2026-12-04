"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { buildPassageId } from "@/lib/bible-books";
import {
  DEFAULT_BIBLE_IDS,
  fetchBilingualPassage,
  fetchChapterVerseCount,
} from "@/lib/bible-api";
import {
  DEFAULT_VERSE_TIMEZONE,
  ensureDailyVerseForDate,
  fetchVerseSettings,
} from "@/lib/verse-sync";

export interface VerseInput {
  date: string;
  reference_es: string;
  text_es: string;
  reference_en?: string;
  text_en?: string;
  bible_id_es?: string;
  bible_id_en?: string;
}

async function requireAdminSession() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false as const, error: "No autenticado" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") {
    return { ok: false as const, error: "No autorizado" };
  }

  return { ok: true as const, supabase };
}

export async function saveVerseAction(input: VerseInput) {
  const auth = await requireAdminSession();
  if (!auth.ok) return { ok: false, error: auth.error };

  const date = input.date || new Date().toISOString().slice(0, 10);

  const records: Array<{
    date: string;
    locale: string;
    reference: string;
    text: string;
    source: string;
    bible_id: string | null;
  }> = [
    {
      date,
      locale: "es",
      reference: input.reference_es.trim(),
      text: input.text_es.trim(),
      source: "manual",
      bible_id: input.bible_id_es ?? null,
    },
  ];

  if (input.reference_en?.trim() && input.text_en?.trim()) {
    records.push({
      date,
      locale: "en",
      reference: input.reference_en.trim(),
      text: input.text_en.trim(),
      source: "manual",
      bible_id: input.bible_id_en ?? null,
    });
  }

  let { error } = await auth.supabase
    .from("verses")
    .upsert(records, { onConflict: "date,locale" });

  // Compatibilidad si la migración con columnas source/bible_id aún no se ejecutó
  if (error && /source|bible_id/i.test(error.message)) {
    const minimalRecords = records.map(({ date: d, locale, reference, text }) => ({
      date: d,
      locale,
      reference,
      text,
    }));
    const retry = await auth.supabase
      .from("verses")
      .upsert(minimalRecords, { onConflict: "date,locale" });
    error = retry.error;
  }

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function lookupBiblePassageAction(input: {
  bookId: string;
  chapter: number;
  verseStart: number;
  verseEnd?: number | null;
  bibleIdEs?: string;
  bibleIdEn?: string;
}) {
  const auth = await requireAdminSession();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  try {
    const passageId = buildPassageId(
      input.bookId,
      input.chapter,
      input.verseStart,
      input.verseEnd
    );
    const settings = await fetchVerseSettings(auth.supabase);
    const result = await fetchBilingualPassage({
      passageId,
      bibleIdEs: input.bibleIdEs || settings.bibleIdEs || DEFAULT_BIBLE_IDS.es,
      bibleIdEn: input.bibleIdEn || settings.bibleIdEn || DEFAULT_BIBLE_IDS.en,
    });

    return {
      ok: true as const,
      passageId: result.passageId,
      referenceEs: result.es.reference,
      textEs: result.es.text,
      bibleIdEs: result.es.bibleId,
      referenceEn: result.en.reference,
      textEn: result.en.text,
      bibleIdEn: result.en.bibleId,
    };
  } catch (err: unknown) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Error consultando API.Bible",
    };
  }
}

export async function getChapterVerseCountAction(input: {
  bookId: string;
  chapter: number;
  bibleId?: string;
}) {
  const auth = await requireAdminSession();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  try {
    const count = await fetchChapterVerseCount({
      bookId: input.bookId,
      chapter: input.chapter,
      bibleId: input.bibleId || DEFAULT_BIBLE_IDS.es,
    });
    return { ok: true as const, count };
  } catch (err: unknown) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "No se pudo obtener los versículos",
    };
  }
}

export async function saveVerseSettingsAction(input: {
  autoEnabled: boolean;
  bibleIdEs: string;
  bibleIdEn: string;
  timezone?: string;
}) {
  const auth = await requireAdminSession();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase.from("site_settings").upsert({
    id: "default",
    verse_auto_enabled: input.autoEnabled,
    verse_bible_id_es: input.bibleIdEs.trim() || DEFAULT_BIBLE_IDS.es,
    verse_bible_id_en: input.bibleIdEn.trim() || DEFAULT_BIBLE_IDS.en,
    verse_timezone: input.timezone?.trim() || DEFAULT_VERSE_TIMEZONE,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function generateAutoVerseNowAction(input: {
  date?: string;
  force?: boolean;
}) {
  const auth = await requireAdminSession();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  try {
    const result = await ensureDailyVerseForDate({
      supabase: auth.supabase,
      date: input.date,
      force: Boolean(input.force),
    });

    revalidatePath("/", "layout");
    return {
      ok: true as const,
      result,
    };
  } catch (err: unknown) {
    return {
      ok: false as const,
      error:
        err instanceof Error
          ? err.message
          : "No se pudo generar el versículo automático",
    };
  }
}
