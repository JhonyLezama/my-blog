import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CommentBody } from "./comment-body";

describe("CommentBody", () => {
  it("muestra el texto completo si no supera el límite", () => {
    const text = "Este es un comentario corto y edificante.";
    const html = renderToStaticMarkup(
      React.createElement(CommentBody, {
        body: text,
        maxLength: 100,
        expandLabel: "Ver más",
        collapseLabel: "Ver menos",
      })
    );

    expect(html).toContain(text);
    expect(html).not.toContain("Ver más");
  });

  it("trunca el texto largo y muestra el botón Ver más", () => {
    const longText =
      "Este es un comentario sumamente extenso que sobrepasa con creces el límite establecido para que la interfaz se mantenga limpia y ordenada sin ocupar toda la pantalla de lectura en dispositivos móviles o escritorios.";
    const html = renderToStaticMarkup(
      React.createElement(CommentBody, {
        body: longText,
        maxLength: 80,
        expandLabel: "Ver más",
        collapseLabel: "Ver menos",
      })
    );

    expect(html).toContain("Ver más");
    expect(html).toContain("…");
    expect(html).not.toContain("escritorios.");
  });

  it("trunca si tiene demasiados saltos de línea", () => {
    const multiLine = "Línea 1\nLínea 2\nLínea 3\nLínea 4\nLínea 5\nLínea 6";
    const html = renderToStaticMarkup(
      React.createElement(CommentBody, {
        body: multiLine,
        maxLength: 500,
        maxLines: 3,
        expandLabel: "Ver más",
        collapseLabel: "Ver menos",
      })
    );

    expect(html).toContain("Ver más");
    expect(html).toContain("Línea 3");
    expect(html).not.toContain("Línea 5");
  });
});
