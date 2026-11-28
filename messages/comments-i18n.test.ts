import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const es = JSON.parse(readFileSync(resolve(process.cwd(), "messages/es.json"), "utf8"));
const en = JSON.parse(readFileSync(resolve(process.cwd(), "messages/en.json"), "utf8"));

describe("mensajes de comentarios", () => {
  it("tiene el mismo conjunto de claves en ambos idiomas", () => {
    const expected = [
      "title", "count", "empty", "signIn", "placeholder", "submit", "reply", "edit", "report",
      "send", "cancel", "edited", "hiddenMarker", "deletedMarker", "characters",
      "timeLeft", "reportTitle", "reason_spam", "reason_abuse", "reason_offtopic",
      "reason_other", "details", "unavailable", "error",
      "signInRequired", "parentNotFound", "publishFailed", "editExpired",
      "editFailed", "alreadyReported", "ownReport", "reportFailed", "invalidId",
      "react", "reactionFailed"
    ];
    for (const key of expected) {
      expect(es.comments[key], `es.comments.${key}`).toBeTruthy();
      expect(en.comments[key], `en.comments.${key}`).toBeTruthy();
    }
    expect(Object.keys(es.comments).sort()).toEqual(Object.keys(en.comments).sort());
  });
});
