import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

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

import { Breadcrumbs } from "./breadcrumbs";

describe("Breadcrumbs", () => {
  it("no renderiza nada cuando la lista está vacía", () => {
    const html = renderToStaticMarkup(
      React.createElement(Breadcrumbs, { items: [] })
    );
    expect(html).toBe("");
  });

  it("renderiza enlaces previos y marca la vista actual con aria-current='page'", () => {
    const html = renderToStaticMarkup(
      React.createElement(Breadcrumbs, {
        ariaLabel: "Ruta de navegación",
        items: [
          { label: "Inicio", href: "/" },
          { label: "Panel", href: "/admin" },
          { label: "Artículos", href: "/admin/articles" },
          { label: "Editar" },
        ],
      })
    );

    expect(html).toContain('aria-label="Ruta de navegación"');
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/admin"');
    expect(html).toContain('href="/admin/articles"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("Editar");
  });
});
