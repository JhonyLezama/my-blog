import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BIBLE_BOOKS,
  buildPassageId,
  pickDailyPassageForDate,
} from "./bible-books";
import {
  cleanPassageText,
  fetchBilingualPassage,
  fetchChapterVerseCount,
  fetchPassageFromApiBible,
} from "./bible-api";

describe("bible-books", () => {
  it("contiene los 66 libros canónicos", () => {
    expect(BIBLE_BOOKS).toHaveLength(66);
    expect(BIBLE_BOOKS[0].id).toBe("GEN");
    expect(BIBLE_BOOKS[65].id).toBe("REV");
  });

  it("construye pasajes simples y rangos USFM", () => {
    expect(buildPassageId("JHN", 3, 16)).toBe("JHN.3.16");
    expect(buildPassageId("psa", 23, 1, 3)).toBe("PSA.23.1-PSA.23.3");
    expect(buildPassageId("MAT", 11, 28, 28)).toBe("MAT.11.28");
  });

  it("rechaza libro o rango inválido", () => {
    expect(() => buildPassageId("XXX", 1, 1)).toThrow();
    expect(() => buildPassageId("JHN", 99, 1)).toThrow();
    expect(() => buildPassageId("JHN", 3, 16, 10)).toThrow();
  });

  it("elige pasajes diarios deterministas sin repetir días consecutivos", () => {
    const day1 = pickDailyPassageForDate("2026-12-03");
    const day2 = pickDailyPassageForDate("2026-12-04");
    expect(day1).not.toBe(day2);
    expect(pickDailyPassageForDate("2026-12-03")).toBe(day1);
  });
});

describe("bible-api", () => {
  const originalKey = process.env.BIBLE_API_KEY;
  const originalUrl = process.env.BIBLE_API_URL;

  beforeEach(() => {
    process.env.BIBLE_API_KEY = "test-api-key";
    process.env.BIBLE_API_URL = "https://rest.api.bible/v1";
  });

  afterEach(() => {
    process.env.BIBLE_API_KEY = originalKey;
    process.env.BIBLE_API_URL = originalUrl;
  });

  it("limpia saltos de línea y espacios extra", () => {
    expect(cleanPassageText("  \n  Porque de tal\n  manera amó Dios  \n ")).toBe(
      "Porque de tal manera amó Dios"
    );
  });

  it("consulta un pasaje en español e inglés en paralelo", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const urlStr = String(url);
      if (urlStr.includes("e3f420b9665abaeb-01")) {
        return new Response(
          JSON.stringify({
            data: {
              id: "JHN.3.16",
              bibleId: "e3f420b9665abaeb-01",
              reference: "Juan 3:16",
              content: "  Porque de tal manera amó Dios al mundo...\n",
            },
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          data: {
            id: "JHN.3.16",
            bibleId: "78a9f6124f344018-01",
            reference: "John 3:16",
            content: "  For God so loved the world...\n",
          },
        }),
        { status: 200 }
      );
    }) as unknown as typeof fetch;

    const result = await fetchBilingualPassage(
      { passageId: "JHN.3.16" },
      fetchMock
    );

    expect(result.es.reference).toBe("Juan 3:16");
    expect(result.es.text).toBe("Porque de tal manera amó Dios al mundo...");
    expect(result.en.reference).toBe("John 3:16");
    expect(result.en.text).toBe("For God so loved the world...");
  });

  it("falla claramente si falta BIBLE_API_KEY", async () => {
    delete process.env.BIBLE_API_KEY;
    await expect(
      fetchPassageFromApiBible({
        bibleId: "e3f420b9665abaeb-01",
        passageId: "JHN.3.16",
      })
    ).rejects.toThrow("BIBLE_API_KEY");
  });

  it("obtiene la cantidad de versículos de un capítulo", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ data: [{ id: "1" }, { id: "2" }, { id: "3" }] }), {
        status: 200,
      })
    ) as unknown as typeof fetch;

    const count = await fetchChapterVerseCount(
      { bookId: "JHN", chapter: 3 },
      fetchMock
    );
    expect(count).toBe(3);
  });
});
