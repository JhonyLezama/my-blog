import { describe, it, expect } from "vitest";
import { buildPostQuery } from "./posts";

describe("buildPostQuery", () => {
  it("filtra por idioma y estado publicado", () => {
    const q = buildPostQuery({ locale: "es" });
    expect(q.locale).toBe("es");
    expect(q.status).toBe("published");
  });

  it("respeta el límite", () => {
    const q = buildPostQuery({ locale: "en", limit: 3 });
    expect(q.limit).toBe(3);
  });

  it("por defecto trae 6 artículos", () => {
    expect(buildPostQuery({ locale: "es" }).limit).toBe(6);
  });
});
