import { describe, expect, it } from "vitest";
import {
  FAVORITES_STORAGE_KEY,
  MAX_STORED_FAVORITES,
  clearFavorites,
  isPostFavorite,
  loadFavorites,
  parseFavorites,
  removeFavoriteItem,
  toggleFavorite,
} from "./favorites";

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

describe("favorites", () => {
  it("guarda y alterna favoritos sin duplicar por idioma y slug", () => {
    const storage = createMemoryStorage();

    const first = toggleFavorite(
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
    expect(first.saved).toBe(true);
    expect(isPostFavorite("es", "paz-interior", storage)).toBe(true);

    toggleFavorite(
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

    const esItems = loadFavorites("es", 6, storage);
    expect(esItems).toHaveLength(2);
    expect(esItems[0]?.slug).toBe("salud-diaria");
    expect(esItems[1]?.slug).toBe("paz-interior");

    // Volver a pulsar sobre un favorito lo quita
    const removed = toggleFavorite(
      {
        slug: "paz-interior",
        locale: "es",
        title: "Paz interior",
        readingMinutes: 5,
      },
      storage
    );
    expect(removed.saved).toBe(false);
    expect(isPostFavorite("es", "paz-interior", storage)).toBe(false);
    expect(loadFavorites("es", 6, storage)).toHaveLength(1);
  });

  it("separa favoritos por idioma y permite quitar o limpiar solo un idioma", () => {
    const storage = createMemoryStorage();

    toggleFavorite(
      { slug: "fe-es", locale: "es", title: "Fe", readingMinutes: 3, now: 1000 },
      storage
    );
    toggleFavorite(
      { slug: "fe-2", locale: "es", title: "Fe 2", readingMinutes: 4, now: 1500 },
      storage
    );
    toggleFavorite(
      { slug: "faith-en", locale: "en", title: "Faith", readingMinutes: 3, now: 2000 },
      storage
    );

    const remainingEs = removeFavoriteItem("es", "fe-es", storage);
    expect(remainingEs.map((item) => item.slug)).toEqual(["fe-2"]);
    expect(loadFavorites("en", 6, storage)).toHaveLength(1);

    clearFavorites("es", storage);
    expect(loadFavorites("es", 6, storage)).toHaveLength(0);
    expect(loadFavorites("en", 6, storage)).toHaveLength(1);
    expect(storage.getItem(FAVORITES_STORAGE_KEY)).not.toBeNull();

    clearFavorites("en", storage);
    expect(storage.getItem(FAVORITES_STORAGE_KEY)).toBeNull();
  });

  it("tolera JSON inválido y limita el máximo almacenado", () => {
    expect(parseFavorites("not-json")).toEqual([]);
    expect(parseFavorites(JSON.stringify([{ slug: "" }]))).toEqual([]);

    const storage = createMemoryStorage();
    for (let i = 0; i < MAX_STORED_FAVORITES + 5; i++) {
      toggleFavorite(
        {
          slug: `post-${i}`,
          locale: "es",
          title: `Post ${i}`,
          readingMinutes: 2,
          now: 1000 + i,
        },
        storage
      );
    }

    const stored = parseFavorites(storage.getItem(FAVORITES_STORAGE_KEY));
    expect(stored).toHaveLength(MAX_STORED_FAVORITES);
    expect(stored[0]?.slug).toBe(`post-${MAX_STORED_FAVORITES + 4}`);
  });
});
