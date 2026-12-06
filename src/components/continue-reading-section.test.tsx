import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({
  useTranslations: (namespace?: string) => (key: string, params?: Record<string, unknown>) => {
    if (namespace === "home") {
      if (key === "continueTitle") return "Continúa donde lo dejaste";
      if (key === "continueClear") return "Limpiar";
      if (key === "continueRemove") return "Quitar de recientes";
      if (key === "continueProgress") return `${params?.progress}% leído`;
      if (key === "continueCompleted") return "Leído";
      if (key === "continueStarted") return "Recién abierto";
      if (key === "continueArticleFallback") return "Lectura";
    }
    if (namespace === "post" && key === "readingTime") {
      return `${params?.minutes} min de lectura`;
    }
    return key;
  },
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

import { ContinueReadingSection } from "./continue-reading-section";

describe("ContinueReadingSection", () => {
  it("no renderiza nada cuando no hay historial", () => {
    const html = renderToStaticMarkup(
      React.createElement(ContinueReadingSection, {
        locale: "es",
        initialItems: [],
      })
    );
    expect(html).toBe("");
  });

  it("muestra los artículos visitados con su progreso, categoría y enlaces", () => {
    const html = renderToStaticMarkup(
      React.createElement(ContinueReadingSection, {
        locale: "es",
        initialItems: [
          {
            slug: "caminar-en-paz",
            locale: "es",
            title: "Caminar en paz cada día",
            category: "Fe",
            readingMinutes: 6,
            progress: 48,
            visitedAt: 2000,
          },
          {
            slug: "descanso-semanal",
            locale: "es",
            title: "El valor del descanso",
            category: null,
            readingMinutes: 4,
            progress: 100,
            visitedAt: 1000,
          },
        ],
      })
    );

    expect(html).toContain("Continúa donde lo dejaste");
    expect(html).toContain("Limpiar");
    expect(html).toContain("Caminar en paz cada día");
    expect(html).toContain("48% leído");
    expect(html).toContain("6 min de lectura");
    expect(html).toContain('href="/blog/caminar-en-paz"');
    expect(html).toContain("El valor del descanso");
    expect(html).toContain("Leído");
    expect(html).toContain("Lectura");
    expect(html).toContain('href="/blog/descanso-semanal"');
  });
});
