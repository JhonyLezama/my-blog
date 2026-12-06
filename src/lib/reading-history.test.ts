import { describe, expect, it } from "vitest";
import {
  MAX_STORED_HISTORY,
  READING_HISTORY_STORAGE_KEY,
  applyReadingProgress,
  clearReadingHistory,
  dismissReadingHistoryItem,
  loadReadingHistory,
  parseReadingHistory,
  recordReadingVisit,
  saveReadingProgress,
} from "./reading-history";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe("reading-history", () => {
  it("registra visitas recientes sin duplicar por idioma y slug", () => {
    const storage = createMemoryStorage();

    recordReadingVisit(
      {
        slug: "paz-interior",
        locale: "es",
        title: "Paz interior",
        category: "Fe",
        readingMinutes: 5,
        now: 1000,
      },
      storage
    );
    recordReadingVisit(
      {
        slug: "salud-diaria",
        locale: "es",
        title: "Salud diaria",
        category: "Salud",
        readingMinutes: 4,
        now: 2000,
      },
      storage
    );
    recordReadingVisit(
      {
        slug: "paz-interior",
        locale: "es",
        title: "Paz interior (actualizado)",
        category: "Fe",
        readingMinutes: 5,
        now: 3000,
      },
      storage
    );

    const esItems = loadReadingHistory("es", 3, storage);
    expect(esItems).toHaveLength(2);
    expect(esItems[0]?.slug).toBe("paz-interior");
    expect(esItems[0]?.title).toBe("Paz interior (actualizado)");
    expect(esItems[1]?.slug).toBe("salud-diaria");
  });

  it("actualiza el avance máximo y conserva el progreso al volver a visitar", () => {
    const storage = createMemoryStorage();

    recordReadingVisit(
      {
        slug: "descanso",
        locale: "es",
        title: "El descanso",
        readingMinutes: 6,
        now: 1000,
      },
      storage
    );
    saveReadingProgress("es", "descanso", 62, storage);
    saveReadingProgress("es", "descanso", 25, storage);

    recordReadingVisit(
      {
        slug: "descanso",
        locale: "es",
        title: "El descanso",
        readingMinutes: 6,
        now: 2000,
      },
      storage
    );

    const items = loadReadingHistory("es", 3, storage);
    expect(items[0]?.progress).toBe(62);
  });

  it("separa historial por idioma y permite descartar o limpiar solo un idioma", () => {
    const storage = createMemoryStorage();

    recordReadingVisit(
      { slug: "fe-es", locale: "es", title: "Fe", readingMinutes: 3, now: 1000 },
      storage
    );
    recordReadingVisit(
      { slug: "salud-es", locale: "es", title: "Salud", readingMinutes: 4, now: 2000 },
      storage
    );
    recordReadingVisit(
      { slug: "faith-en", locale: "en", title: "Faith", readingMinutes: 3, now: 3000 },
      storage
    );

    dismissReadingHistoryItem("es", "fe-es", storage);
    expect(loadReadingHistory("es", 3, storage).map((i) => i.slug)).toEqual(["salud-es"]);
    expect(loadReadingHistory("en", 3, storage).map((i) => i.slug)).toEqual(["faith-en"]);

    clearReadingHistory("es", storage);
    expect(loadReadingHistory("es", 3, storage)).toEqual([]);
    expect(loadReadingHistory("en", 3, storage).map((i) => i.slug)).toEqual(["faith-en"]);
  });

  it("tolera JSON corrupto o entradas inválidas y respeta el límite almacenado", () => {
    expect(parseReadingHistory("{no-valido")).toEqual([]);
    expect(parseReadingHistory(JSON.stringify([{ slug: "" }, null, 42]))).toEqual([]);

    const storage = createMemoryStorage();
    for (let i = 0; i < MAX_STORED_HISTORY + 4; i += 1) {
      recordReadingVisit(
        {
          slug: `post-${i}`,
          locale: "es",
          title: `Artículo ${i}`,
          readingMinutes: 3,
          now: i + 1,
        },
        storage
      );
    }

    const stored = parseReadingHistory(storage.getItem(READING_HISTORY_STORAGE_KEY));
    expect(stored).toHaveLength(MAX_STORED_HISTORY);
    expect(stored[0]?.slug).toBe(`post-${MAX_STORED_HISTORY + 3}`);
  });

  it("limita el progreso entre 0 y 100", () => {
    const base = [
      {
        slug: "a",
        locale: "en" as const,
        title: "Article A",
        category: null,
        readingMinutes: 4,
        progress: 10,
        visitedAt: 100,
      },
    ];
    expect(applyReadingProgress(base, "en", "a", 145)[0]?.progress).toBe(100);
  });
});
