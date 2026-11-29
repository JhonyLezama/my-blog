import { describe, expect, it } from "vitest";
import {
  isNewsletterStatusOk,
  newsletterPath,
  newsletterStatusPath,
} from "./newsletter-urls";

const TOKEN = "11111111-1111-4111-8111-111111111111";

describe("newsletterPath", () => {
  it("incluye idioma y token codificado", () => {
    expect(newsletterPath("confirm", "es", TOKEN)).toBe(
      `/api/newsletter/confirm?locale=es&token=${TOKEN}`
    );
    expect(newsletterPath("unsubscribe", "en", TOKEN)).toBe(
      `/api/newsletter/unsubscribe?locale=en&token=${TOKEN}`
    );
  });
});

describe("isNewsletterStatusOk", () => {
  it("solo acepta ok", () => {
    expect(isNewsletterStatusOk("ok")).toBe(true);
    expect(isNewsletterStatusOk("invalid")).toBe(false);
    expect(isNewsletterStatusOk("bogus")).toBe(false);
    expect(isNewsletterStatusOk(undefined)).toBe(false);
  });
});

describe("newsletterStatusPath", () => {
  it("dirige a la pagina de estado correcta", () => {
    expect(newsletterStatusPath("es", "confirm", "ok")).toBe(
      "/es/newsletter/confirmed?status=ok"
    );
    expect(newsletterStatusPath("en", "unsubscribe", "invalid")).toBe(
      "/en/newsletter/unsubscribed?status=invalid"
    );
  });
});
