import { describe, expect, it } from "vitest";
import {
  newsletterSubscribeSchema,
  newsletterTokenSchema,
  isHoneypotFilled,
} from "./newsletter-validation";

const TOKEN = "11111111-1111-4111-8111-111111111111";

describe("newsletterSubscribeSchema", () => {
  it("normaliza el email y exige locale y source validos", () => {
    expect(
      newsletterSubscribeSchema.parse({
        email: "  User@Example.COM ",
        locale: "es",
        source: "footer",
      })
    ).toEqual({ email: "user@example.com", locale: "es", source: "footer" });
    expect(() =>
      newsletterSubscribeSchema.parse({ email: "no-email", locale: "es", source: "home" })
    ).toThrow();
    expect(() =>
      newsletterSubscribeSchema.parse({ email: "a@b.com", locale: "fr", source: "home" })
    ).toThrow();
    expect(() =>
      newsletterSubscribeSchema.parse({ email: "a@b.com", locale: "es", source: "article" })
    ).toThrow();
  });
});

describe("newsletterTokenSchema", () => {
  it("acepta UUID y rechaza texto arbitrario", () => {
    expect(newsletterTokenSchema.parse(TOKEN)).toBe(TOKEN);
    expect(() => newsletterTokenSchema.parse("not-a-uuid")).toThrow();
  });
});

describe("isHoneypotFilled", () => {
  it("detecta relleno incluso con espacios", () => {
    expect(isHoneypotFilled(undefined)).toBe(false);
    expect(isHoneypotFilled("   ")).toBe(false);
    expect(isHoneypotFilled(" bot@example.com ")).toBe(true);
  });
});
