import { describe, expect, it, vi } from "vitest";
import { SESSION_STORAGE_KEY, getOrCreateSessionId, isUuid } from "./analytics-session";

const VALID = "660e8400-e29b-41d4-a716-446655440099";

function createStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

describe("isUuid", () => {
  it("accepts uuid values and rejects anything else", () => {
    expect(isUuid(VALID)).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
  });
});

describe("getOrCreateSessionId", () => {
  it("reuses a valid session id stored for the tab", () => {
    const storage = createStorage({ [SESSION_STORAGE_KEY]: VALID });
    const generate = vi.fn(() => "11111111-1111-4111-8111-111111111111");

    expect(getOrCreateSessionId(storage, generate)).toBe(VALID);
    expect(generate).not.toHaveBeenCalled();
    expect(storage.data.get(SESSION_STORAGE_KEY)).toBe(VALID);
  });

  it("creates and stores a new session id when missing or invalid", () => {
    const storage = createStorage({ [SESSION_STORAGE_KEY]: "not-a-uuid" });
    const generated = "22222222-2222-4222-8222-222222222222";

    expect(getOrCreateSessionId(storage, () => generated)).toBe(generated);
    expect(storage.data.get(SESSION_STORAGE_KEY)).toBe(generated);
  });

  it("falls back to a fresh id when storage is unavailable", () => {
    const storage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    const generated = "33333333-3333-4333-8333-333333333333";

    expect(getOrCreateSessionId(storage, () => generated)).toBe(generated);
  });
});
