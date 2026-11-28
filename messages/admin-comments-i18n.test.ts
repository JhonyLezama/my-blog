import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const es = JSON.parse(readFileSync(resolve(process.cwd(), "messages/es.json"), "utf8"));
const en = JSON.parse(readFileSync(resolve(process.cwd(), "messages/en.json"), "utf8"));

describe("mensajes de moderación", () => {
  it("tiene las claves de la cola y las acciones en ambos idiomas", () => {
    const expected = [
      "title", "reports", "recent", "none", "hide", "restore", "delete",
      "resolve", "reasons", "empty", "open", "resolved", "confirmDelete",
      "error", "sessionExpired", "updateFailed", "resolveFailed", "invalidId"
    ];
    for (const key of expected) {
      expect(es.adminComments[key], `es.adminComments.${key}`).toBeTruthy();
      expect(en.adminComments[key], `en.adminComments.${key}`).toBeTruthy();
    }
    expect(Object.keys(es.adminComments).sort()).toEqual(Object.keys(en.adminComments).sort());
  });
});
