import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");

describe("estilos del artículo publicado", () => {
  it("define tipografía para el contenido enriquecido", () => {
    expect(css).toContain(".prose");
    for (const selector of [
      ".prose h2",
      ".prose h3",
      ".prose strong",
      ".prose blockquote",
      ".prose img",
      ".prose figcaption",
    ]) {
      expect(css).toContain(selector);
    }
  });

  it("define estilos para los tres bloques personalizados", () => {
    expect(css).toContain(".prose-verse");
    expect(css).toContain(".prose-health");
    expect(css).toContain(".prose-video");
  });
});
