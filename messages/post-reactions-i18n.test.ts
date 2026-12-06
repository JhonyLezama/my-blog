import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const es = JSON.parse(readFileSync(resolve(process.cwd(), "messages/es.json"), "utf8"));
const en = JSON.parse(readFileSync(resolve(process.cwd(), "messages/en.json"), "utf8"));

describe("mensajes de reacciones al artículo", () => {
  it("tiene las mismas claves en ambos idiomas", () => {
    const expected = [
      "reactionsTitle",
      "reactionAmen",
      "reactionHelped",
      "reactionFailed",
      "reactionSignIn",
    ];

    for (const key of expected) {
      expect(es.post[key], `es.post.${key}`).toBeTruthy();
      expect(en.post[key], `en.post.${key}`).toBeTruthy();
    }
    expect(Object.keys(es.post).sort()).toEqual(Object.keys(en.post).sort());
  });
});
