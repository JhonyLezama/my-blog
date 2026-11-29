import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const es = JSON.parse(readFileSync(resolve(process.cwd(), "messages/es.json"), "utf8"));
const en = JSON.parse(readFileSync(resolve(process.cwd(), "messages/en.json"), "utf8"));

const newsletterKeys = [
  "title", "description", "emailLabel", "placeholder", "submit", "submitting",
  "success", "error", "honeypot", "confirmedTitle", "confirmedBody",
  "unsubscribedTitle", "unsubscribedBody", "invalidTitle", "invalidBody",
  "emailSubject", "emailHeading", "emailIntro", "emailConfirm",
  "emailUnsubscribe", "emailFooter",
];

const adminKeys = [
  "title", "empty", "all", "pending", "confirmed", "unsubscribed",
  "email", "status", "subscribed", "confirmedAt", "unsubscribedAt", "invalidStatus", "error",
];

describe("mensajes de newsletter", () => {
  it("tiene las mismas claves en es y en", () => {
    for (const key of newsletterKeys) {
      expect(es.newsletter[key], `es.newsletter.${key}`).toBeTruthy();
      expect(en.newsletter[key], `en.newsletter.${key}`).toBeTruthy();
    }
    for (const key of adminKeys) {
      expect(es.adminSubscribers[key], `es.adminSubscribers.${key}`).toBeTruthy();
      expect(en.adminSubscribers[key], `en.adminSubscribers.${key}`).toBeTruthy();
    }
    expect(Object.keys(es.newsletter).sort()).toEqual(Object.keys(en.newsletter).sort());
    expect(Object.keys(es.adminSubscribers).sort()).toEqual(Object.keys(en.adminSubscribers).sort());
  });
});
