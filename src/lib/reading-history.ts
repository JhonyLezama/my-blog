import type { Locale } from "@/lib/i18n";

export const READING_HISTORY_STORAGE_KEY = "aliento:reading-history:v1";
export const MAX_STORED_HISTORY = 12;
export const MAX_HOME_HISTORY = 3;

export interface ReadingHistoryItem {
  slug: string;
  locale: Locale;
  title: string;
  category: string | null;
  readingMinutes: number;
  progress: number;
  visitedAt: number;
}

export interface RecordVisitInput {
  slug: string;
  locale: Locale;
  title: string;
  category?: string | null;
  readingMinutes: number;
  now?: number;
}

function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

function isValidItem(raw: unknown): raw is ReadingHistoryItem {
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
    typeof item.progress === "number" &&
    typeof item.visitedAt === "number"
  );
}

/** Lee y normaliza el historial de lectura almacenado en JSON. */
export function parseReadingHistory(rawJson: string | null): ReadingHistoryItem[] {
  if (!rawJson) return [];
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidItem)
      .map((item) => ({
        ...item,
        category: item.category ?? null,
        readingMinutes: Math.max(1, Math.round(item.readingMinutes)),
        progress: clampProgress(item.progress),
      }))
      .sort((a, b) => b.visitedAt - a.visitedAt)
      .slice(0, MAX_STORED_HISTORY);
  } catch {
    return [];
  }
}

/** Registra o actualiza la visita a un artículo en la lista pura de historial. */
export function upsertReadingVisit(
  history: ReadingHistoryItem[],
  input: RecordVisitInput
): ReadingHistoryItem[] {
  const cleanSlug = input.slug.trim();
  const cleanTitle = input.title.trim();
  if (!cleanSlug || !cleanTitle) return history;

  const existing = history.find(
    (item) => item.locale === input.locale && item.slug === cleanSlug
  );
  const rest = history.filter(
    (item) => !(item.locale === input.locale && item.slug === cleanSlug)
  );

  const nextItem: ReadingHistoryItem = {
    slug: cleanSlug,
    locale: input.locale,
    title: cleanTitle,
    category: input.category?.trim() || null,
    readingMinutes: Math.max(1, Math.round(input.readingMinutes || 1)),
    progress: existing?.progress ?? 0,
    visitedAt: input.now ?? Date.now(),
  };

  return [nextItem, ...rest]
    .sort((a, b) => b.visitedAt - a.visitedAt)
    .slice(0, MAX_STORED_HISTORY);
}

/** Actualiza el porcentaje de lectura guardado para un artículo ya visitado. */
export function applyReadingProgress(
  history: ReadingHistoryItem[],
  locale: Locale,
  slug: string,
  progress: number
): ReadingHistoryItem[] {
  const nextProgress = clampProgress(progress);
  let changed = false;

  const next = history.map((item) => {
    if (item.locale !== locale || item.slug !== slug) return item;
    const merged = Math.max(item.progress, nextProgress);
    if (merged === item.progress) return item;
    changed = true;
    return { ...item, progress: merged };
  });

  return changed ? next : history;
}

/** Elimina un artículo del historial para el idioma indicado. */
export function removeReadingItem(
  history: ReadingHistoryItem[],
  locale: Locale,
  slug: string
): ReadingHistoryItem[] {
  return history.filter((item) => !(item.locale === locale && item.slug === slug));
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

function writeHistory(items: ReadingHistoryItem[], storage?: Storage | null): void {
  const target = getStorage(storage);
  if (!target) return;
  try {
    if (items.length === 0) {
      target.removeItem(READING_HISTORY_STORAGE_KEY);
    } else {
      target.setItem(READING_HISTORY_STORAGE_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignorar errores de cuota o modo privado
  }
}

/** Obtiene los últimos artículos visitados filtrados por idioma. */
export function loadReadingHistory(
  locale: Locale,
  limit = MAX_HOME_HISTORY,
  storage?: Storage | null
): ReadingHistoryItem[] {
  const target = getStorage(storage);
  if (!target) return [];
  try {
    const all = parseReadingHistory(target.getItem(READING_HISTORY_STORAGE_KEY));
    return all.filter((item) => item.locale === locale).slice(0, limit);
  } catch {
    return [];
  }
}

/** Guarda la visita a un artículo en `localStorage`. */
export function recordReadingVisit(
  input: RecordVisitInput,
  storage?: Storage | null
): ReadingHistoryItem[] {
  const target = getStorage(storage);
  if (!target) return [];
  try {
    const current = parseReadingHistory(target.getItem(READING_HISTORY_STORAGE_KEY));
    const next = upsertReadingVisit(current, input);
    writeHistory(next, target);
    return next;
  } catch {
    return [];
  }
}

/** Actualiza el avance de lectura de un artículo en `localStorage`. */
export function saveReadingProgress(
  locale: Locale,
  slug: string,
  progress: number,
  storage?: Storage | null
): void {
  const target = getStorage(storage);
  if (!target) return;
  try {
    const current = parseReadingHistory(target.getItem(READING_HISTORY_STORAGE_KEY));
    const next = applyReadingProgress(current, locale, slug, progress);
    if (next !== current) {
      writeHistory(next, target);
    }
  } catch {
    // Ignorar errores de almacenamiento
  }
}

/** Quita un artículo específico del historial local. */
export function dismissReadingHistoryItem(
  locale: Locale,
  slug: string,
  storage?: Storage | null
): ReadingHistoryItem[] {
  const target = getStorage(storage);
  if (!target) return [];
  try {
    const current = parseReadingHistory(target.getItem(READING_HISTORY_STORAGE_KEY));
    const next = removeReadingItem(current, locale, slug);
    writeHistory(next, target);
    return next.filter((item) => item.locale === locale);
  } catch {
    return [];
  }
}

/** Limpia los artículos guardados del idioma activo en `localStorage`. */
export function clearReadingHistory(
  locale: Locale,
  storage?: Storage | null
): void {
  const target = getStorage(storage);
  if (!target) return;
  try {
    const current = parseReadingHistory(target.getItem(READING_HISTORY_STORAGE_KEY));
    const remaining = current.filter((item) => item.locale !== locale);
    writeHistory(remaining, target);
  } catch {
    // Ignorar errores de almacenamiento
  }
}
