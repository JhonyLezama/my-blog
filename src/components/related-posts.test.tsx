import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, params?: Record<string, unknown>) => {
    if (key === "related") return "También te puede interesar";
    if (key === "readingTime") return `${params?.minutes} min de lectura`;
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

import { RelatedPosts } from "./related-posts";
import type { RelatedPostItem } from "@/lib/related-posts";

describe("RelatedPosts", () => {
  it("no renderiza nada si la lista de posts está vacía", () => {
    const html = renderToStaticMarkup(
      React.createElement(RelatedPosts, { posts: [], locale: "es" })
    );
    expect(html).toBe("");
  });

  it("renderiza el título y las cards de recomendación", () => {
    const posts: RelatedPostItem[] = [
      {
        id: "p1",
        title: "Paz en la tormenta",
        slug: "paz-en-la-tormenta",
        excerpt: "Extracto",
        coverPath: null,
        contentHtml: null,
        readingMinutes: 4,
        publishedAt: "2026-11-20T00:00:00Z",
        categoryName: "Fe",
      },
    ];

    const html = renderToStaticMarkup(
      React.createElement(RelatedPosts, { posts, locale: "es" })
    );

    expect(html).toContain("También te puede interesar");
    expect(html).toContain("Paz en la tormenta");
    expect(html).toContain("Fe");
    expect(html).toContain("4 min de lectura");
    expect(html).toContain('href="/blog/paz-en-la-tormenta"');
  });
});
