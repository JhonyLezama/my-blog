import { describe, it, expect } from "vitest";
import {
  buildOAuthRedirectTo,
  buildAuthErrorUrl,
  normalizeNext,
  publicBaseUrl,
  shouldUseGoogleAuth,
} from "./auth-urls";

describe("normalizeNext", () => {
  it("añade el prefijo del idioma cuando falta", () => {
    expect(normalizeNext("/admin", "es")).toBe("/es/admin");
    expect(normalizeNext("/blog/hola", "en")).toBe("/en/blog/hola");
  });

  it("no duplica un prefijo ya presente", () => {
    expect(normalizeNext("/es/admin", "es")).toBe("/es/admin");
    expect(normalizeNext("/en/admin", "es")).toBe("/en/admin");
  });

  it("vuelve a la portada del idioma si no hay destino válido", () => {
    expect(normalizeNext(null, "es")).toBe("/es");
    expect(normalizeNext("/", "en")).toBe("/en");
    expect(normalizeNext("admin", "es")).toBe("/es");
  });

  it("no permite una redirección externa con //", () => {
    expect(normalizeNext("//evil.example", "es")).toBe("/es//evil.example");
  });
});

describe("buildOAuthRedirectTo", () => {
  it("construye el callback con idioma y codifica next", () => {
    expect(buildOAuthRedirectTo("http://localhost:3000", "es", "/admin")).toBe(
      "http://localhost:3000/es/auth/callback?next=%2Fes%2Fadmin"
    );
  });

  it("respeta el idioma del navegador", () => {
    expect(buildOAuthRedirectTo("http://localhost:3000", "en", "/admin")).toBe(
      "http://localhost:3000/en/auth/callback?next=%2Fen%2Fadmin"
    );
  });
});

describe("buildAuthErrorUrl", () => {
  it("mantiene el idioma del usuario", () => {
    expect(buildAuthErrorUrl("http://localhost:3000", "en")).toBe(
      "http://localhost:3000/en/auth/auth-code-error"
    );
  });
});

describe("publicBaseUrl", () => {
  const origin = "http://localhost:3000/es/auth/callback";

  it("mantiene http en localhost aunque llegue x-forwarded-host", () => {
    expect(publicBaseUrl(origin, new Headers({ "x-forwarded-host": "localhost:3000" }))).toBe(
      "http://localhost:3000"
    );
  });

  it("usa https detrás de un proxy con x-forwarded-proto", () => {
    expect(
      publicBaseUrl(
        origin,
        new Headers({
          "x-forwarded-host": "aliento.example",
          "x-forwarded-proto": "https",
        })
      )
    ).toBe("https://aliento.example");
  });

  it("asume https si el host reenviado es externo y no hay proto", () => {
    expect(publicBaseUrl(origin, new Headers({ "x-forwarded-host": "aliento.example" }))).toBe(
      "https://aliento.example"
    );
  });

  it("acepta valores múltiples en x-forwarded-proto", () => {
    expect(
      publicBaseUrl(
        origin,
        new Headers({
          "x-forwarded-host": "aliento.example",
          "x-forwarded-proto": "https, http",
        })
      )
    ).toBe("https://aliento.example");
  });
});

describe("shouldUseGoogleAuth", () => {
  it("desactiva Google OAuth en entorno local", () => {
    expect(shouldUseGoogleAuth({})).toBe(false);
    expect(shouldUseGoogleAuth({ NODE_ENV: "development" })).toBe(false);
    expect(shouldUseGoogleAuth({ NODE_ENV: "production" })).toBe(false);
  });

  it("activa Google OAuth únicamente cuando corre en Vercel", () => {
    expect(shouldUseGoogleAuth({ VERCEL: "1" })).toBe(true);
  });
});
