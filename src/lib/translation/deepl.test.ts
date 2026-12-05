import { describe, expect, it, vi } from "vitest";
import { resolveDeepLApiUrl, translateWithDeepL } from "./deepl";

describe("resolveDeepLApiUrl", () => {
  it("normaliza URLs base y completas de DeepL", () => {
    expect(resolveDeepLApiUrl(undefined)).toBe("https://api-free.deepl.com/v2/translate");
    expect(resolveDeepLApiUrl("https://api-free.deepl.com")).toBe(
      "https://api-free.deepl.com/v2/translate"
    );
    expect(resolveDeepLApiUrl("https://api.deepl.com/v2/")).toBe(
      "https://api.deepl.com/v2/translate"
    );
    expect(resolveDeepLApiUrl("https://api.deepl.com/v2/translate")).toBe(
      "https://api.deepl.com/v2/translate"
    );
  });
});

describe("translateWithDeepL", () => {
  it("omite cadenas vacías y conserva sus posiciones originales", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        translations: [{ text: "Hello" }, { text: "World" }],
      }),
    });

    const result = await translateWithDeepL(["", "Hola", "   ", "Mundo"], {
      sourceLocale: "es",
      targetLocale: "en",
      tagHandling: "html",
      ignoreTags: ["code"],
      config: {
        apiKey: "test-key",
        apiUrl: "https://api-free.deepl.com/v2/translate",
      },
      fetchFn: fetchMock as unknown as typeof fetch,
    });

    expect(result).toEqual(["", "Hello", "   ", "World"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api-free.deepl.com/v2/translate");
    expect(init.headers).toMatchObject({
      Authorization: "DeepL-Auth-Key test-key",
    });
    expect(JSON.parse(String(init.body))).toEqual({
      text: ["Hola", "Mundo"],
      source_lang: "ES",
      target_lang: "EN-US",
      preserve_formatting: true,
      tag_handling: "html",
      ignore_tags: ["code"],
    });
  });

  it("divide en lotes cuando supera el límite de elementos", async () => {
    const fetchMock = vi.fn().mockImplementation(async (_url: string, init: RequestInit) => {
      const parsed = JSON.parse(String(init.body)) as { text: string[] };
      return {
        ok: true,
        status: 200,
        json: async () => ({
          translations: parsed.text.map((item) => ({ text: `EN:${item}` })),
        }),
      };
    });

    const inputs = Array.from({ length: 45 }, (_, i) => `Frase ${i + 1}`);
    const result = await translateWithDeepL(inputs, {
      sourceLocale: "es",
      targetLocale: "en",
      config: {
        apiKey: "test-key",
        apiUrl: "https://api-free.deepl.com/v2/translate",
      },
      fetchFn: fetchMock as unknown as typeof fetch,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result[0]).toBe("EN:Frase 1");
    expect(result[44]).toBe("EN:Frase 45");
  });

  it("devuelve error descriptivo ante cuota agotada (456)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 456,
      json: async () => ({ message: "Quota exceeded" }),
    });

    await expect(
      translateWithDeepL(["Hola"], {
        sourceLocale: "es",
        targetLocale: "en",
        config: {
          apiKey: "test-key",
          apiUrl: "https://api-free.deepl.com/v2/translate",
        },
        fetchFn: fetchMock as unknown as typeof fetch,
      })
    ).rejects.toThrow(/límite mensual/i);
  });
});
