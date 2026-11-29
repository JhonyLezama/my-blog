import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({
  useTranslations: (namespace?: string) => (key: string, params?: Record<string, unknown>) => {
    if (namespace === "home" && key === "featured") return "Destacado";
    if (namespace === "post" && key === "readingTime") return `${params?.minutes} min de lectura`;
    if (namespace === "post" && key === "readArticle") return "Leer artículo";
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

import { FeaturedPostCard } from "./featured-post-card";
import type { FeaturedPostData } from "./featured-post-card";

describe("FeaturedPostCard", () => {
  const post: FeaturedPostData = {
    id: "f1",
    title: "El descanso en medio del caos",
    slug: "el-descanso-en-medio-del-caos",
    excerpt: "Una reflexión profunda sobre cómo encontrar paz en la vida cotidiana.",
    readingMinutes: 5,
    publishedAt: "2026-11-28T00:00:00Z",
    coverPath: null,
    contentHtml: null,
    categoryName: "Fe y Salud",
  };

  it("renderiza correctamente los datos del artículo destacado", () => {
    const html = renderToStaticMarkup(
      React.createElement(FeaturedPostCard, { post, locale: "es" })
    );

    expect(html).toContain("Destacado");
    expect(html).toContain("El descanso en medio del caos");
    expect(html).toContain("Fe y Salud");
    expect(html).toContain("5 min de lectura");
    expect(html).toContain("Leer artículo");
    expect(html).toContain('href="/blog/el-descanso-en-medio-del-caos"');
  });
});
