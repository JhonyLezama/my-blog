export interface BibleVersionOption {
  id: string;
  abbr: string;
  name: string;
  locale: "es" | "en";
}

export const SPANISH_BIBLES: readonly BibleVersionOption[] = [
  { id: "e3f420b9665abaeb-01", abbr: "LBLA", name: "La Biblia de las Américas", locale: "es" },
  { id: "592420522e16049f-01", abbr: "RVR09", name: "Reina Valera 1909", locale: "es" },
  { id: "b32b9d1b64b4ef29-01", abbr: "BES", name: "La Biblia en Español Sencillo", locale: "es" },
  { id: "48acedcf8595c754-01", abbr: "PdDpt", name: "Palabra de Dios para ti", locale: "es" },
  { id: "482ddd53705278cc-02", abbr: "VBL", name: "Versión Biblia Libre", locale: "es" },
] as const;

export const ENGLISH_BIBLES: readonly BibleVersionOption[] = [
  { id: "78a9f6124f344018-01", abbr: "NIV", name: "New International Version", locale: "en" },
  { id: "63097d2a0a2f7db3-01", abbr: "NKJV", name: "New King James Version", locale: "en" },
  { id: "bba9f40183526463-01", abbr: "BSB", name: "Berean Standard Bible", locale: "en" },
  { id: "de4e12af7f28f599-02", abbr: "KJV", name: "King James Version", locale: "en" },
  { id: "9879dbb7cfe39e4d-04", abbr: "WEB", name: "World English Bible", locale: "en" },
] as const;

export const DEFAULT_BIBLE_IDS = {
  es: SPANISH_BIBLES[0].id,
  en: ENGLISH_BIBLES[0].id,
} as const;

export interface ApiBiblePassage {
  bibleId: string;
  passageId: string;
  reference: string;
  text: string;
  copyright?: string;
}

export interface BilingualPassageResult {
  passageId: string;
  es: ApiBiblePassage;
  en: ApiBiblePassage;
}

function getApiBibleConfig(): { baseUrl: string; apiKey: string } {
  const apiKey = process.env.BIBLE_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("BIBLE_API_KEY no está configurada en el servidor");
  }
  const rawBase = process.env.BIBLE_API_URL?.trim() || "https://rest.api.bible/v1";
  const baseUrl = rawBase.replace(/\/+$/, "");
  return { baseUrl, apiKey };
}

export function cleanPassageText(raw: string): string {
  return raw
    .replace(/\r?\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function fetchPassageFromApiBible(
  {
    bibleId,
    passageId,
  }: {
    bibleId: string;
    passageId: string;
  },
  fetchFn: typeof fetch = fetch
): Promise<ApiBiblePassage> {
  const { baseUrl, apiKey } = getApiBibleConfig();
  const params = new URLSearchParams({
    "content-type": "text",
    "include-notes": "false",
    "include-titles": "false",
    "include-chapter-numbers": "false",
    "include-verse-numbers": "false",
  });

  const url = `${baseUrl}/bibles/${encodeURIComponent(bibleId)}/passages/${encodeURIComponent(passageId)}?${params.toString()}`;
  const res = await fetchFn(url, {
    headers: { "api-key": apiKey },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(
      `Error consultando API.Bible (${res.status}) para ${passageId}: ${detail.slice(0, 160)}`
    );
  }

  const payload = (await res.json()) as {
    data?: {
      id?: string;
      bibleId?: string;
      reference?: string;
      content?: string;
      copyright?: string;
    };
  };

  const data = payload?.data;
  const text = cleanPassageText(data?.content ?? "");
  if (!text) {
    throw new Error(`La API no devolvió texto para el pasaje ${passageId}`);
  }

  return {
    bibleId: data?.bibleId ?? bibleId,
    passageId: data?.id ?? passageId,
    reference: (data?.reference ?? passageId).trim(),
    text,
    copyright: data?.copyright,
  };
}

export async function fetchBilingualPassage(
  {
    passageId,
    bibleIdEs = DEFAULT_BIBLE_IDS.es,
    bibleIdEn = DEFAULT_BIBLE_IDS.en,
  }: {
    passageId: string;
    bibleIdEs?: string;
    bibleIdEn?: string;
  },
  fetchFn: typeof fetch = fetch
): Promise<BilingualPassageResult> {
  const [es, en] = await Promise.all([
    fetchPassageFromApiBible({ bibleId: bibleIdEs, passageId }, fetchFn),
    fetchPassageFromApiBible({ bibleId: bibleIdEn, passageId }, fetchFn),
  ]);

  return { passageId, es, en };
}

/**
 * Obtiene la cantidad de versículos de un capítulo en API.Bible
 * para poblar los selectores de versículo inicial y final en el panel admin.
 */
export async function fetchChapterVerseCount(
  {
    bibleId = DEFAULT_BIBLE_IDS.es,
    bookId,
    chapter,
  }: {
    bibleId?: string;
    bookId: string;
    chapter: number;
  },
  fetchFn: typeof fetch = fetch
): Promise<number> {
  const { baseUrl, apiKey } = getApiBibleConfig();
  const chapterId = `${bookId.toUpperCase()}.${chapter}`;
  const url = `${baseUrl}/bibles/${encodeURIComponent(bibleId)}/chapters/${encodeURIComponent(chapterId)}/verses`;

  const res = await fetchFn(url, {
    headers: { "api-key": apiKey },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw new Error(`No se pudieron cargar los versículos de ${chapterId} (${res.status})`);
  }

  const payload = (await res.json()) as { data?: Array<{ id?: string }> };
  const count = payload?.data?.length ?? 0;
  if (count <= 0) {
    throw new Error(`Capítulo sin versículos disponibles: ${chapterId}`);
  }
  return count;
}
