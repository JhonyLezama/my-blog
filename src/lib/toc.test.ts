import { describe, expect, it } from "vitest";
import {
  computeReadingProgress,
  decodeHtmlEntities,
  extractTableOfContents,
  findActiveHeadingId,
} from "./toc";

describe("extractTableOfContents", () => {
  it("extrae h2 y h3, genera IDs ASCII únicos y conserva atributos previos", () => {
    const html = `
      <p>Intro</p>
      <h2>¿Por qué descansar?</h2>
      <p>Texto...</p>
      <h3>La práctica diaria</h3>
      <h2 class="custom"><strong>Fe &amp; salud</strong></h2>
      <h3>La práctica diaria</h3>
    `;
    const result = extractTableOfContents(html);

    expect(result.headings).toEqual([
      { id: "por-que-descansar", text: "¿Por qué descansar?", level: 2 },
      { id: "la-practica-diaria", text: "La práctica diaria", level: 3 },
      { id: "fe-salud", text: "Fe & salud", level: 2 },
      { id: "la-practica-diaria-2", text: "La práctica diaria", level: 3 },
    ]);

    expect(result.html).toContain('<h2 id="por-que-descansar">');
    expect(result.html).toContain('<h3 id="la-practica-diaria">');
    expect(result.html).toContain('<h2 class="custom" id="fe-salud">');
    expect(result.html).toContain('<h3 id="la-practica-diaria-2">');
  });

  it("respeta IDs existentes válidos y omite encabezados vacíos", () => {
    const html = `
      <h2 id="intro-custom">Introducción</h2>
      <h2>   </h2>
      <h3><span>   </span></h3>
    `;
    const result = extractTableOfContents(html);

    expect(result.headings).toEqual([
      { id: "intro-custom", text: "Introducción", level: 2 },
    ]);
    expect(result.html).toContain('<h2 id="intro-custom">Introducción</h2>');
  });
});

describe("decodeHtmlEntities", () => {
  it("decodifica entidades nombradas y numéricas", () => {
    expect(decodeHtmlEntities("Fe &amp; esperanza &#8212; &#x201C;luz&#x201D;")).toBe(
      "Fe & esperanza — “luz”"
    );
  });
});

describe("computeReadingProgress", () => {
  it("devuelve 0 antes de empezar y 100 al completar el artículo", () => {
    expect(
      computeReadingProgress({
        elementTop: 500,
        elementHeight: 2400,
        viewportHeight: 800,
      })
    ).toBe(0);

    expect(
      computeReadingProgress({
        elementTop: -1800,
        elementHeight: 2400,
        viewportHeight: 800,
      })
    ).toBe(100);
  });

  it("calcula un avance intermedio proporcional", () => {
    const pct = computeReadingProgress({
      elementTop: -800,
      elementHeight: 2400,
      viewportHeight: 800,
    });
    expect(pct).toBe(50);
  });
});

describe("findActiveHeadingId", () => {
  it("devuelve el último encabezado que superó el umbral", () => {
    const active = findActiveHeadingId(
      [
        { id: "uno", top: -320 },
        { id: "dos", top: 90 },
        { id: "tres", top: 410 },
      ],
      130
    );
    expect(active).toBe("dos");
  });

  it("devuelve null cuando ningún encabezado alcanzó el umbral", () => {
    const active = findActiveHeadingId(
      [
        { id: "uno", top: 240 },
        { id: "dos", top: 520 },
      ],
      130
    );
    expect(active).toBeNull();
  });
});
