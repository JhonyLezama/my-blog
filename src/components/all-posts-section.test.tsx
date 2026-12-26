import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({
  useTranslations: (namespace?: string) => (key: string) => {
    const messages: Record<string, Record<string, string>> = {
      blog: {
        eyebrow: "Blog",
        allTitle: "Todos los artículos",
        allSubtitle: "Explora todas las reflexiones y artículos publicados.",
        loadMore: "Cargar más",
        loading: "Cargando…",
        empty: "No se encontraron artículos.",
        error: "No se pudieron cargar más artículos. Inténtalo de nuevo.",
      },
      home: {
        filterAll: "Todos",
        searchPlaceholder: "Buscar artículos…",
      },
      post: {
        readingTime: "{minutes} min de lectura",
      },
    };
    return messages[namespace ?? ""]?.[key] ?? key;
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

vi.mock("@/app/[locale]/blog/actions", () => ({
  fetchPublishedPosts: vi.fn(),
}));

import { AllPostsSection } from "./all-posts-section";

const baseItem = {
  id: "1",
  title: "La batalla que libro",
  slug: "la-batalla-que-libro",
  excerpt: "Resumen",
  content_html: "",
  reading_minutes: 6,
  published_at: "2026-12-08T00:00:00.000Z",
  cover_path: null,
  categories: { slug: "devocional", name_es: "Devocional", name_en: "Devotional", icon: "sunrise" },
};

describe("AllPostsSection", () => {
  it("renders initial grouped posts and load more button", () => {
    const html = renderToStaticMarkup(
      React.createElement(AllPostsSection, {
        initialItems: [baseItem],
        initialHasMore: true,
        locale: "es",
        categories: [{ slug: "devocional", name: "Devocional" }],
        pageSize: 12,
      })
    );

    expect(html).toContain("Todos los artículos");
    expect(html).toContain("La batalla que libro");
    expect(html.toLowerCase()).toContain("diciembre");
    expect(html).toContain("Cargar más");
  });

  it("renders empty state when there are no items", () => {
    const html = renderToStaticMarkup(
      React.createElement(AllPostsSection, {
        initialItems: [],
        initialHasMore: false,
        locale: "es",
        categories: [],
        pageSize: 12,
      })
    );

    expect(html).toContain("No se encontraron artículos.");
  });
});
