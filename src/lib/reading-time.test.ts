import { describe, it, expect } from "vitest";
import { readingMinutes } from "./reading-time";

describe("readingMinutes", () => {
  it("redondea hacia arriba a 200 palabras por minuto", () => {
    expect(readingMinutes("<p>" + "palabra ".repeat(200) + "</p>")).toBe(1);
    expect(readingMinutes("<p>" + "palabra ".repeat(201) + "</p>")).toBe(2);
  });

  it("devuelve al menos 1 minuto para contenido vacío", () => {
    expect(readingMinutes("")).toBe(1);
  });
});
