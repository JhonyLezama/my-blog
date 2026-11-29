import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PostCard } from "./post-card";
import type { PostCardData } from "./post-card";

const LinkComponent = ({
  href,
  children,
  ...props
}: {
  href: string;
  children?: React.ReactNode;
  [key: string]: unknown;
}) => React.createElement("a", { href, ...props }, children);

const post: PostCardData = {
  id: "t1",
  title: "Un título con aliento",
  slug: "un-titulo-con-aliento",
  excerpt: "Un extracto breve.",
  readingMinutes: 4,
  publishedAt: "2026-11-28T00:00:00Z",
  coverPath: "media/2026/11/abc",
  contentHtml: "",
  categoryName: "Salud",
};

function render(overrides: Partial<PostCardData> = {}) {
  return renderToStaticMarkup(
    React.createElement(PostCard, {
      post: { ...post, ...overrides },
      locale: "es",
      baseUrl: "https://x.supabase.co/",
      readingTimeLabel: "4 min de lectura",
      LinkComponent,
    })
  );
}

describe("PostCard", () => {
  it("muestra imagen, categoría, fecha, lectura y enlaces", () => {
    const html = render();
    expect(html).toContain("<img");
    expect(html).toContain("abc-400.webp");
    expect(html).toContain('alt="Un título con aliento"');
    expect(html).toContain("Salud");
    expect(html).toContain("28 nov 2026");
    expect(html).toContain("4 min de lectura");
    expect(html.match(/href="\/blog\/un-titulo-con-aliento"/g)).toHaveLength(3);
  });

  it("usa la imagen del artículo cuando no hay portada declarada", () => {
    const html = render({
      coverPath: null,
      contentHtml: '<p>Texto</p><img src="https://x.supabase.co/media/abc-800.webp" alt="foto" />',
    });
    expect(html).toContain("<img");
    expect(html).toContain("abc-400.webp");
  });

  it("usa un placeholder con icono cuando no hay portada", () => {
    const html = render({ coverPath: null });
    expect(html).not.toContain("<img");
    expect(html).toContain("from-olive/10");
    expect(html).toContain("aria-hidden=\"true\"");
    expect(html).toContain("28 nov 2026");
  });

  it("omite la fecha si el post no la tiene", () => {
    const html = render({ publishedAt: null });
    expect(html).not.toContain("28 nov 2026");
    expect(html).not.toContain("M8 2v4M16 2v4M3 10h18");
  });
});
