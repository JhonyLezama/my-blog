import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../app/[locale]/newsletter/actions", () => ({
  subscribeToNewsletter: vi.fn(),
}));

import { NewsletterForm } from "./newsletter-form";

const labels = {
  emailLabel: "Correo electrónico",
  placeholder: "tu@correo.com",
  submit: "Suscribirme",
  submitting: "Enviando…",
  success: "Revisa tu correo",
  error: "No se pudo completar",
  honeypot: "Deja este campo vacío",
};

describe("NewsletterForm", () => {
  it("renderiza email, honeypot oculto y boton", () => {
    const html = renderToStaticMarkup(
      React.createElement(NewsletterForm, { locale: "es", source: "home", labels })
    );
    expect(html).toContain('type="email"');
    expect(html).toContain('name="email"');
    expect(html).toContain('name="website"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("Suscribirme");
  });
});
