import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ensureDailyVerseForDate, getDateInTimezone } from "./verse-sync";

function createMockSupabase({
  existingLocales = [],
}: {
  existingLocales?: string[];
}) {
  const upsert = vi.fn().mockResolvedValue({ error: null });
  const eqVerses = vi.fn().mockResolvedValue({
    data: existingLocales.map((locale) => ({ locale })),
    error: null,
  });
  const selectVerses = vi.fn(() => ({ eq: eqVerses }));

  const maybeSingleSettings = vi.fn().mockResolvedValue({
    data: {
      verse_auto_enabled: true,
      verse_bible_id_es: "e3f420b9665abaeb-01",
      verse_bible_id_en: "78a9f6124f344018-01",
      verse_timezone: "America/Lima",
    },
    error: null,
  });
  const eqSettings = vi.fn(() => ({ maybeSingle: maybeSingleSettings }));
  const selectSettings = vi.fn(() => ({ eq: eqSettings }));

  const from = vi.fn((table: string) => {
    if (table === "site_settings") {
      return { select: selectSettings };
    }
    return { select: selectVerses, upsert };
  });

  return { supabase: { from } as never, upsert };
}

describe("verse-sync", () => {
  const originalKey = process.env.BIBLE_API_KEY;

  beforeEach(() => {
    process.env.BIBLE_API_KEY = "test-key";
  });

  afterEach(() => {
    process.env.BIBLE_API_KEY = originalKey;
  });

  it("calcula la fecha en UTC-5 (America/Lima)", () => {
    // 2026-12-04 04:30 UTC son las 23:30 del 2026-12-03 en America/Lima
    const date = getDateInTimezone("America/Lima", new Date("2026-12-04T04:30:00Z"));
    expect(date).toBe("2026-12-03");
  });

  it("no sobrescribe si ya existen es y en para la fecha", async () => {
    const { supabase, upsert } = createMockSupabase({
      existingLocales: ["es", "en"],
    });
    const fetchMock = vi.fn() as unknown as typeof fetch;

    const result = await ensureDailyVerseForDate(
      { supabase, date: "2026-12-04" },
      fetchMock
    );

    expect(result.status).toBe("already_exists");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
  });

  it("solo consulta y guarda el idioma faltante si el admin cargó uno manual", async () => {
    const { supabase, upsert } = createMockSupabase({
      existingLocales: ["es"],
    });
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          data: {
            id: "PSA.23.1",
            bibleId: "78a9f6124f344018-01",
            reference: "Psalms 23:1",
            content: "The LORD is my shepherd, I lack nothing.",
          },
        }),
        { status: 200 }
      )
    ) as unknown as typeof fetch;

    const result = await ensureDailyVerseForDate(
      { supabase, date: "2026-12-04" },
      fetchMock
    );

    expect(result.status).toBe("synced");
    expect(result.syncedLocales).toEqual(["en"]);
    expect(upsert).toHaveBeenCalledTimes(1);
    const [records] = upsert.mock.calls[0];
    expect(records).toHaveLength(1);
    expect(records[0].locale).toBe("en");
    expect(records[0].source).toBe("auto");
  });
});
