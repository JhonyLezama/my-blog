import { describe, expect, it } from "vitest";
import { resolveSiteOrigin } from "./site-url";

describe("resolveSiteOrigin", () => {
  it("prioriza NEXT_PUBLIC_SITE_URL y quita la barra final", () => {
    expect(
      resolveSiteOrigin({
        siteUrl: "https://aliento.blog/",
        host: "localhost:3000",
        protocol: "http",
      })
    ).toBe("https://aliento.blog");
  });

  it("usa el host de la petición cuando no hay sitio configurado", () => {
    expect(
      resolveSiteOrigin({
        siteUrl: null,
        host: "aliento.blog",
        protocol: "https",
      })
    ).toBe("https://aliento.blog");
  });

  it("usa http en localhost cuando no hay protocolo", () => {
    expect(
      resolveSiteOrigin({ siteUrl: null, host: "localhost:3000" })
    ).toBe("http://localhost:3000");
    expect(
      resolveSiteOrigin({ siteUrl: null, host: "127.0.0.1:3001" })
    ).toBe("http://127.0.0.1:3001");
  });

  it("usa https para dominios públicos cuando no hay protocolo", () => {
    expect(
      resolveSiteOrigin({ siteUrl: null, host: "blog.ejemplo.com" })
    ).toBe("https://blog.ejemplo.com");
  });

  it("cae en localhost si no hay ningún dato", () => {
    expect(resolveSiteOrigin({ siteUrl: null, host: null })).toBe(
      "http://localhost:3000"
    );
  });
});
