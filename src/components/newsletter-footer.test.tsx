import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { pathname } = vi.hoisted(() => ({ pathname: { value: "/es" } }));

vi.mock("next/navigation", () => ({ usePathname: () => pathname.value }));
vi.mock("./newsletter-form-section", () => ({
  NewsletterFormSection: () => "FORMULARIO",
}));

import { NewsletterFooter } from "./newsletter-footer";

describe("NewsletterFooter", () => {
  beforeEach(() => {
    pathname.value = "/es";
  });

  it("oculta el formulario en la portada", () => {
    const html = renderToStaticMarkup(
      React.createElement(NewsletterFooter, { locale: "es" })
    );
    expect(html).not.toContain("FORMULARIO");
  });

  it("muestra el formulario en el resto de paginas", () => {
    pathname.value = "/es/newsletter/confirmed";
    const html = renderToStaticMarkup(
      React.createElement(NewsletterFooter, { locale: "es" })
    );
    expect(html).toContain("FORMULARIO");
  });
});
