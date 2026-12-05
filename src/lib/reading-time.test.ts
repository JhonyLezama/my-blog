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

  it("suma tiempo de lectura por las imágenes del artículo", () => {
    const words = "<p>" + "palabra ".repeat(200) + "</p>";
    // 200 palabras (60 s) + primera imagen (12 s) = 72 s → 2 min
    expect(readingMinutes(`${words}<img src="foto.webp" alt="foto" />`)).toBe(2);
  });

  it("ignora el contenido de scripts y estilos", () => {
    const fuera = `<script>${"palabra ".repeat(500)}</script><style>${"palabra ".repeat(500)}</style>`;
    expect(readingMinutes(`<p>${"palabra ".repeat(10)}</p>${fuera}`)).toBe(1);
  });

  it("no cuenta entidades HTML como palabras", () => {
    const texto = "<p>" + "palabra ".repeat(195) + "&nbsp;".repeat(20) + "</p>";
    expect(readingMinutes(texto)).toBe(1);
  });

  it("cuenta palabras con acentos y apóstrofos como una sola", () => {
    const texto = "<p>" + "canción d'arte ".repeat(100) + "</p>";
    expect(readingMinutes(texto)).toBe(1);
  });
});
