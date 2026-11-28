import { describe, it, expect } from "vitest";
import { isLocale, defaultLocale, locales } from "./i18n";

describe("configuración de idiomas", () => {
  it("acepta solo es y en", () => {
    expect(isLocale("es")).toBe(true);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale("")).toBe(false);
  });

  it("usa español como idioma por defecto", () => {
    expect(defaultLocale).toBe("es");
    expect(locales).toEqual(["es", "en"]);
  });
});
