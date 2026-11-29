import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, send, requestHeaders } = vi.hoisted(() => ({
  rpc: vi.fn(),
  send: vi.fn(),
  requestHeaders: new Headers(),
}));

vi.mock("./supabase/admin", () => ({ createAdminClient: async () => ({ rpc }) }));
vi.mock("./newsletter-email", () => ({ sendNewsletterConfirmation: send }));
vi.mock("next/headers", () => ({ headers: async () => requestHeaders }));

import { subscribeToNewsletter } from "../app/[locale]/newsletter/actions";

const C = "11111111-1111-4111-8111-111111111111";
const U = "22222222-2222-4222-8222-222222222222";

afterEach(() => vi.unstubAllEnvs());

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEWSLETTER_SITE_URL", "https://aliento.test");
  requestHeaders.set("host", "evil.example");
  requestHeaders.set("x-forwarded-host", "evil.example");
  requestHeaders.set("x-forwarded-proto", "https");
  rpc.mockResolvedValue({
    data: [{ id: "s1", confirm_token: C, unsubscribe_token: U, send_confirmation: true }],
    error: null,
  });
  send.mockResolvedValue(true);
});

describe("subscribeToNewsletter", () => {
  it("normaliza el email y envia la confirmacion con URLs absolutas", async () => {
    expect(
      await subscribeToNewsletter({
        email: "  User@Example.COM ",
        locale: "es",
        source: "home",
      })
    ).toEqual({ ok: true });

    expect(rpc).toHaveBeenCalledWith(
      "newsletter_subscribe",
      expect.objectContaining({ p_email: "user@example.com", p_locale: "es", p_source: "home" })
    );
    expect(send).toHaveBeenCalledWith({
      to: "user@example.com",
      locale: "es",
      confirmUrl: `https://aliento.test/api/newsletter/confirm?locale=es&token=${C}`,
      unsubscribeUrl: `https://aliento.test/api/newsletter/unsubscribe?locale=es&token=${U}`,
    });
  });

  it("honeypot relleno no toca la base de datos", async () => {
    expect(
      await subscribeToNewsletter({
        email: "a@b.com",
        locale: "es",
        source: "footer",
        website: "bot@example.com",
      })
    ).toEqual({ ok: true });
    expect(rpc).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("no reenvia correo para un pendiente", async () => {
    rpc.mockResolvedValueOnce({
      data: [{ id: "s1", confirm_token: C, unsubscribe_token: U, send_confirmation: false }],
      error: null,
    });
    expect(await subscribeToNewsletter({ email: "a@b.com", locale: "en", source: "home" })).toEqual({
      ok: true,
    });
    expect(send).not.toHaveBeenCalled();
  });

  it("fallo de Resend no rompe el alta y se registra", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    send.mockResolvedValueOnce(false);
    expect(await subscribeToNewsletter({ email: "a@b.com", locale: "es", source: "home" })).toEqual({
      ok: true,
    });
    expect(errorSpy).toHaveBeenCalledWith("[newsletter] confirmation email failed", {
      locale: "es",
    });
    errorSpy.mockRestore();
  });

  it("sin URL canonica no envia correo con enlaces de headers", async () => {
    vi.stubEnv("NEWSLETTER_SITE_URL", "");
    expect(await subscribeToNewsletter({ email: "a@b.com", locale: "es", source: "home" })).toEqual({
      ok: true,
    });
    expect(send).not.toHaveBeenCalled();
  });

  it("error de base de datos devuelve error concreto", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: "db down" } });
    expect(await subscribeToNewsletter({ email: "a@b.com", locale: "es", source: "home" })).toEqual({
      ok: false,
      error: "subscribeFailed",
    });
  });
});
