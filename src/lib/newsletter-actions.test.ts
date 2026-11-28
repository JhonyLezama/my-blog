import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, send } = vi.hoisted(() => ({ rpc: vi.fn(), send: vi.fn() }));

vi.mock("./supabase/server", () => ({ createClient: async () => ({ rpc }) }));
vi.mock("./newsletter-email", () => ({ sendNewsletterConfirmation: send }));
vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({ host: "aliento.test", "x-forwarded-proto": "https" }),
}));

import { subscribeToNewsletter } from "../app/[locale]/newsletter/actions";

const C = "11111111-1111-4111-8111-111111111111";
const U = "22222222-2222-4222-8222-222222222222";

beforeEach(() => {
  vi.clearAllMocks();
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

  it("fallo de Resend no rompe el alta", async () => {
    send.mockResolvedValueOnce(false);
    expect(await subscribeToNewsletter({ email: "a@b.com", locale: "es", source: "home" })).toEqual({
      ok: true,
    });
  });

  it("error de base de datos devuelve error concreto", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: "db down" } });
    expect(await subscribeToNewsletter({ email: "a@b.com", locale: "es", source: "home" })).toEqual({
      ok: false,
      error: "subscribeFailed",
    });
  });
});
