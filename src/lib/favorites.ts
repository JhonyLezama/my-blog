import type { Locale } from "@/lib/i18n";

export const FAVORITES_STORAGE_KEY = "aliento:favorites:v1";
export const FAVORITES_CHANGED_EVENT = "aliento:favorites-changed";
export const MAX_STORED_FAVORITES = 30;
export const MAX_HOME_FAVORITES = 6;

export interface FavoriteItem {
  slug: string;
  locale: Locale;
  title: string;
  category: string | null;
  readingMinutes: number;
  savedAt: number;
}

export interface SaveFavoriteInput {
  slug: string;
  locale: Locale;
  title: string;
  category?: string | null;
  readingMinutes: number;
  now?: number;
}

function isValidFavoriteItem(raw: unknown): raw is FavoriteItem {
  if (!raw || typeof raw !== "object") return false;
  const item = raw as Record<string, unknown>;
  return (
    typeof item.slug === "string" &&
    item.slug.length > 0 &&
    (item.locale === "es" || item.locale === "en") &&
    typeof item.title === "string" &&
    item.title.length > 0 &&
    (item.category === null || item.category === undefined || typeof item.category === "string") &&
    typeof item.readingMinutes === "number" &&
    typeof item.savedAt === "number"
  );
}

/** Lee y normaliza los artículos favoritos almacenados en JSON. */
export function parseFavorites(rawJson: string | null): FavoriteItem[] {
  if (!rawJson) return [];
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidFavoriteItem)
      .map((item) => ({
        ...item,
        category: item.category ?? null,
        readingMinutes: Math.max(1, Math.round(item.readingMinutes)),
      }))
      .sort((a, b) => b.savedAt - a.savedAt)
      .slice(0, MAX_STORED_FAVORITES);
  } catch {
    return [];
  }
}

/** Comprueba si un artículo está en la lista pura de favoritos. */
export function isFavoriteInList(
  favorites: FavoriteItem[],
  locale: Locale,
  slug: string
): boolean {
  const cleanSlug = slug.trim();
  if (!cleanSlug) return false;
  return favorites.some((item) => item.locale === locale && item.slug === cleanSlug);
}

/** Agrega o actualiza un artículo en la lista pura de favoritos. */
export function upsertFavorite(
  favorites: FavoriteItem[],
  input: SaveFavoriteInput
): FavoriteItem[] {
  const cleanSlug = input.slug.trim();
  const cleanTitle = input.title.trim();
  if (!cleanSlug || !cleanTitle) return favorites;

  const rest = favorites.filter(
    (item) => !(item.locale === input.locale && item.slug === cleanSlug)
  );

  const nextItem: FavoriteItem = {
    slug: cleanSlug,
    locale: input.locale,
    title: cleanTitle,
    category: input.category?.trim() || null,
    readingMinutes: Math.max(1, Math.round(input.readingMinutes || 1)),
    savedAt: input.now ?? Date.now(),
  };

  return [nextItem, ...rest]
    .sort((a, b) => b.savedAt - a.savedAt)
    .slice(0, MAX_STORED_FAVORITES);
}

/** Quita un artículo de la lista pura de favoritos para el idioma indicado. */
export function removeFavorite(
  favorites: FavoriteItem[],
  locale: Locale,
  slug: string
): FavoriteItem[] {
  const cleanSlug = slug.trim();
  return favorites.filter(
    (item) => !(item.locale === locale && item.slug === cleanSlug)
  );
}

function getStorage(storage?: Storage | null): Storage | null {
  if (storage !== undefined) return storage;
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function notifyFavoritesChanged(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new Event(FAVORITES_CHANGED_EVENT));
  } catch {
    // Ignorar en entornos sin soporte de CustomEvent/Event
  }
}

function writeFavorites(
  items: FavoriteItem[],
  storage?: Storage | null
): void {
  const target = getStorage(storage);
  if (!target) return;
  try {
    if (items.length === 0) {
      target.removeItem(FAVORITES_STORAGE_KEY);
    } else {
      target.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(items));
    }
    if (storage === undefined) {
      notifyFavoritesChanged();
    }
  } catch {
    // Ignorar errores de cuota o modo privado
  }
}

/** Obtiene los artículos favoritos guardados para un idioma. */
export function loadFavorites(
  locale: Locale,
  limit = MAX_HOME_FAVORITES,
  storage?: Storage | null
): FavoriteItem[] {
  const target = getStorage(storage);
  if (!target) return [];
  try {
    const all = parseFavorites(target.getItem(FAVORITES_STORAGE_KEY));
    return all.filter((item) => item.locale === locale).slice(0, limit);
  } catch {
    return [];
  }
}

/** Indica si el artículo indicado está guardado en `localStorage`. */
export function isPostFavorite(
  locale: Locale,
  slug: string,
  storage?: Storage | null
): boolean {
  const target = getStorage(storage);
  if (!target) return false;
  try {
    const all = parseFavorites(target.getItem(FAVORITES_STORAGE_KEY));
    return isFavoriteInList(all, locale, slug);
  } catch {
    return false;
  }
}

/** Alterna el estado de favorito de un artículo en `localStorage`. */
export function toggleFavorite(
  input: SaveFavoriteInput,
  storage?: Storage | null
): { saved: boolean; items: FavoriteItem[] } {
  const target = getStorage(storage);
  if (!target) return { saved: false, items: [] };
  try {
    const current = parseFavorites(target.getItem(FAVORITES_STORAGE_KEY));
    const alreadySaved = isFavoriteInList(current, input.locale, input.slug);
    const next = alreadySaved
      ? removeFavorite(current, input.locale, input.slug)
      : upsertFavorite(current, input);
    writeFavorites(next, target);
    if (storage === undefined) {
      // writeFavorites ya notifica cuando storage es undefined; no duplicar.
    }
    return {
      saved: !alreadySaved,
      items: next.filter((item) => item.locale === input.locale),
    };
  } catch {
    return { saved: false, items: [] };
  }
}

/** Elimina un artículo específico de los favoritos locales. */
export function removeFavoriteItem(
  locale: Locale,
  slug: string,
  storage?: Storage | null
): FavoriteItem[] {
  const target = getStorage(storage);
  if (!target) return [];
  try {
    const current = parseFavorites(target.getItem(FAVORITES_STORAGE_KEY));
    const next = removeFavorite(current, locale, slug);
    writeFavorites(next, target);
    return next.filter((item) => item.locale === locale);
  } catch {
    return [];
  }
}

/** Limpia todos los favoritos del idioma activo en `localStorage`. */
export function clearFavorites(
  locale: Locale,
  storage?: Storage | null
): void {
  const target = getStorage(storage);
  if (!target) return;
  try {
    const current = parseFavorites(target.getItem(FAVORITES_STORAGE_KEY));
    const remaining = current.filter((item) => item.locale !== locale);
    writeFavorites(remaining, target);
  } catch {
    // Ignorar errores de almacenamiento
  }
}
