import { describe, expect, it, vi } from "vitest";
import { fetchVerseOfTheDay, DEFAULT_VERSES } from "./verses";

describe("fetchVerseOfTheDay", () => {
  it("devuelve el versículo de la base de datos si existe", async () => {
    const mockVerse = {
      id: "v1",
      date: "2026-11-28",
      locale: "es",
      reference: "Salmos 23:1",
      text: "Jehová es mi pastor; nada me faltará.",
    };

    const maybeSingle = vi.fn().mockResolvedValue({ data: mockVerse, error: null });
    const limit = vi.fn(() => ({ maybeSingle }));
    const order = vi.fn(() => ({ limit }));
    const lte = vi.fn(() => ({ order }));
    const eq = vi.fn(() => ({ lte }));
    const select = vi.fn(() => ({ eq }));
    const from = vi.fn(() => ({ select }));

    const supabase = { from } as never;

    const result = await fetchVerseOfTheDay(supabase, "es", "2026-11-28");

    expect(result.reference).toBe("Salmos 23:1");
    expect(result.text).toContain("Jehová es mi pastor");
  });

  it("devuelve el versículo por defecto si no hay registros o hay error", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: { message: "error" } });
    const limit = vi.fn(() => ({ maybeSingle }));
    const order = vi.fn(() => ({ limit }));
    const lte = vi.fn(() => ({ order }));
    const eq = vi.fn(() => ({ lte }));
    const select = vi.fn(() => ({ eq }));
    const from = vi.fn(() => ({ select }));

    const supabase = { from } as never;

    const result = await fetchVerseOfTheDay(supabase, "es", "2026-11-28");

    expect(result.reference).toBe(DEFAULT_VERSES.es.reference);
    expect(result.text).toBe(DEFAULT_VERSES.es.text);
  });
});
