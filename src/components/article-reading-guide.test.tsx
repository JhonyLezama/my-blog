import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({
  useTranslations: (namespace?: string) => (key: string, params?: Record<string, unknown>) => {
    if (namespace === "nav" && key === "home") return "Inicio";
    if (namespace === "breadcrumbs" && key === "label") return "Ruta de navegación";
    if (key === "tocTitle") return "Índice del artículo";
    if (key === "tocShort") return "Índice";
    if (key === "tocSections") return `${params?.count} secciones`;
    if (key === "readingProgress") return "Progreso de lectura";
    if (key === "backToTop") return "Volver arriba";
    if (key === "closeToc") return "Cerrar índice";
    if (key === "by") return `Por ${params?.author}`;
    if (key === "published") return `Publicado el ${params?.date}`;
    if (key === "readingTime") return `${params?.minutes} min de lectura`;
    if (key === "back") return "Volver al inicio";
    return key;
  },
}));

vi.mock("../app/[locale]/blog/[slug]/actions", () => ({
  togglePostReaction: vi.fn(),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children?: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement("a", { href, ...props }, children),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children?: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement("a", { href, ...props }, children),
}));

import { InlineTableOfContents } from "./article-reading-guide";
import { ArticleView } from "./ArticleView";

describe("InlineTableOfContents", () => {
  it("no se renderiza si hay menos de 2 secciones", () => {
    const html = renderToStaticMarkup(
      React.createElement(InlineTableOfContents, {
        headings: [{ id: "unica", text: "Única sección", level: 2 }],
      })
    );
    expect(html).toBe("");
  });

  it("muestra el índice con enlaces y conteo cuando hay 2 o más secciones", () => {
    const html = renderToStaticMarkup(
      React.createElement(InlineTableOfContents, {
        headings: [
          { id: "intro", text: "Introducción", level: 2 },
          { id: "detalle", text: "Detalle clave", level: 3 },
        ],
        activeId: "detalle",
      })
    );
    expect(html).toContain("Índice del artículo");
    expect(html).toContain("2 secciones");
    expect(html).toContain('href="#intro"');
    expect(html).toContain('href="#detalle"');
  });
});

describe("ArticleView con índice y barra de progreso", () => {
  const longHtml = `
    <h2>Primer paso</h2>
    <p>Contenido inicial del artículo.</p>
    <h3>Hábito diario</h3>
    <p>Más detalles prácticos.</p>
    <h2>Conclusión</h2>
    <p>Cierre reflexivo.</p>
  `;

  it("inyecta IDs en los encabezados y muestra barra de progreso e índice en vista pública", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArticleView, {
        title: "Caminar con paz",
        html: longHtml,
        minutes: 6,
        date: "05/12/2026",
        category: "Fe",
        locale: "es",
      })
    );

    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-label="Progreso de lectura"');
    expect(html).toContain('aria-label="Ruta de navegación"');
    expect(html).toContain("Índice del artículo");
    expect(html).toContain("3 secciones");
    expect(html).toContain('<h2 id="primer-paso">Primer paso</h2>');
    expect(html).toContain('<h3 id="habito-diario">Hábito diario</h3>');
    expect(html).toContain('<h2 id="conclusion">Conclusión</h2>');
  });

  it("omite la barra fija de lectura en modo vista previa (con onBack)", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArticleView, {
        title: "Caminar con paz",
        html: longHtml,
        minutes: 6,
        date: "05/12/2026",
        category: "Fe",
        locale: "es",
        onBack: () => {},
      })
    );

    expect(html).not.toContain('role="progressbar"');
    expect(html).not.toContain('aria-label="Ruta de navegación"');
    expect(html).toContain("Índice del artículo");
  });

  it("muestra las reacciones al artículo cuando recibe postId", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArticleView, {
        title: "Caminar con paz",
        html: longHtml,
        minutes: 6,
        date: "05/12/2026",
        category: "Fe",
        locale: "es",
        postId: "33333333-3333-4333-8333-333333333333",
        reactionCounts: { amen: 2, helped: 0 },
        viewerReactions: ["amen"],
      })
    );

    expect(html).toContain("🙏");
    expect(html).toContain("❤️");
    expect(html).toContain(">2<");
    expect(html).toContain('aria-pressed="true"');
  });

  it("no muestra reacciones en la vista previa del editor", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArticleView, {
        title: "Caminar con paz",
        html: longHtml,
        minutes: 6,
        date: "05/12/2026",
        category: "Fe",
        locale: "es",
        postId: "33333333-3333-4333-8333-333333333333",
        reactionCounts: { amen: 2, helped: 0 },
        viewerReactions: ["amen"],
        onBack: () => {},
      })
    );

    expect(html).not.toContain("🙏");
    expect(html).not.toContain("❤️");
  });
});
