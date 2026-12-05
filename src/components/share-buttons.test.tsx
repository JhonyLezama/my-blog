import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, params?: Record<string, unknown>) => {
    if (key === "share") return "Compartir";
    if (key === "copyLink") return "Copiar enlace";
    if (key === "copied") return "¡Enlace copiado!";
    if (key === "copyFailed") return "No se pudo copiar";
    if (key === "shareNative") return "Compartir…";
    if (key === "shareOn") return `Compartir en ${params?.network}`;
    return key;
  },
}));

import { ShareButtons } from "./share-buttons";

const url = "https://aliento.blog/es/blog/descanso";

function render() {
  return renderToStaticMarkup(
    React.createElement(ShareButtons, {
      title: "Fe y salud",
      path: "/es/blog/descanso",
      url,
    })
  );
}

describe("ShareButtons", () => {
  it("muestra compartir, copiar enlace y las redes principales", () => {
    const html = render();
    expect(html).toContain("Compartir");
    expect(html).toContain("Copiar enlace");
    expect(html).toContain("wa.me");
    expect(html).toContain("facebook.com/sharer");
    expect(html).toContain("x.com/intent/post");
    expect(html).toContain("t.me/share");
    expect(html).toContain("mailto:");
  });

  it("abre las redes en otra pestaña y con etiquetas accesibles", () => {
    const html = render();
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('aria-label="Compartir en WhatsApp"');
    expect(html).toContain('aria-label="Compartir en Facebook"');
    expect(html).toContain('aria-label="Compartir en X"');
  });

  it("incluye la URL del artículo en los enlaces", () => {
    const html = render();
    expect(html).toContain(encodeURIComponent(url));
  });
});
