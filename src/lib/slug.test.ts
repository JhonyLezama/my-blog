import { describe, it, expect } from "vitest";
import { slugify, uniqueSlug } from "./slug";

describe("slugify", () => {
  it("quita acentos, puntuación y pasa a minúsculas", () => {
    expect(slugify("¡Hola, Mundo! ¿Qué tal?")).toBe("hola-mundo-que-tal");
    expect(slugify("Fe y salud — Año nuevo")).toBe("fe-y-salud-ano-nuevo");
  });

  it("colapsa separadores y recorta guiones", () => {
    expect(slugify("  ---Hola   mundo---  ")).toBe("hola-mundo");
  });

  it("devuelve vacío si no quedan caracteres válidos", () => {
    expect(slugify("¡¿!?")).toBe("");
  });
});

describe("uniqueSlug", () => {
  it("devuelve el slug base si está libre", () => {
    expect(uniqueSlug("hola mundo", [])).toBe("hola-mundo");
  });

  it("añade un sufijo incremental si está ocupado", () => {
    expect(uniqueSlug("hola mundo", ["hola-mundo"])).toBe("hola-mundo-2");
    expect(uniqueSlug("hola mundo", ["hola-mundo", "hola-mundo-2"])).toBe("hola-mundo-3");
  });

  it("usa un slug de reserva si el título no genera ninguno", () => {
    expect(uniqueSlug("¡¿!", [])).toBe("articulo");
  });
});
