/** Clave de sessionStorage donde vive el identificador anónimo de la pestaña. */
export const SESSION_STORAGE_KEY = "aliento_session_id";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

/** UUID v4 válido a partir del reloj y valores aleatorios, para navegadores sin `randomUUID`. */
export function createId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    // Continúa con el respaldo manual.
  }

  const bytes = new Uint8Array(16);
  try {
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
  } catch {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  const now = Date.now();
  bytes[0] = (now >>> 24) & 0xff;
  bytes[1] = (now >>> 16) & 0xff;
  bytes[2] = (now >>> 8) & 0xff;
  bytes[3] = now & 0xff;
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

type SessionStorage = Pick<Storage, "getItem" | "setItem">;

/**
 * Devuelve el identificador anónimo de la pestaña, creándolo la primera vez.
 * Si sessionStorage no está disponible, usa uno nuevo para este montaje.
 */
export function getOrCreateSessionId(
  storage: SessionStorage,
  generate: () => string = createId
): string {
  try {
    const stored = storage.getItem(SESSION_STORAGE_KEY);
    if (stored && isUuid(stored)) return stored;
    const id = generate();
    storage.setItem(SESSION_STORAGE_KEY, id);
    return id;
  } catch {
    return generate();
  }
}
