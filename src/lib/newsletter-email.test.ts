import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true, status: 200 });
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("RESEND_API_KEY", "test-key");
  vi.stubEnv("NEWSLETTER_FROM_EMAIL", "Aliento <hola@aliento.test>");
});

afterEach(() => vi.unstubAllEnvs());

import esMessages from "../../messages/es.json";
import { sendNewsletterConfirmation } from "./newsletter-email";

const URLS = {
  confirmUrl: "https://aliento.test/api/newsletter/confirm?locale=es&token=abc",
  unsubscribeUrl: "https://aliento.test/api/newsletter/unsubscribe?locale=es&token=def",
};

describe("sendNewsletterConfirmation", () => {
  it("envia el correo bilingue con ambos enlaces", async () => {
    expect(
      await sendNewsletterConfirmation({ to: "lector@example.com", locale: "es", ...URLS })
    ).toBe(true);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer test-key");
    const body = JSON.parse(init.body as string);
    expect(body.to).toBe("lector@example.com");
    expect(body.from).toBe("Aliento <hola@aliento.test>");
    expect(body.subject).toBe("Confirma tu suscripción a Aliento");
    expect(body.html).toContain(URLS.confirmUrl);
    expect(body.html).toContain(URLS.unsubscribeUrl);
    expect(body.text).toContain(URLS.confirmUrl);
    expect(body.text).toContain(URLS.unsubscribeUrl);

    await sendNewsletterConfirmation({ to: "reader@example.com", locale: "en", ...URLS });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string).subject).toBe(
      "Confirm your Aliento subscription"
    );
  });

  it("usa el copy de las claves i18n", async () => {
    await sendNewsletterConfirmation({ to: "lector@example.com", locale: "es", ...URLS });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body.subject).toBe(esMessages.newsletter.emailSubject);
    expect(body.html).toContain(esMessages.newsletter.emailUnsubscribe);
  });

  it("sin clave no llama a fetch", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    expect(await sendNewsletterConfirmation({ to: "a@b.com", locale: "es", ...URLS })).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("un error HTTP devuelve false", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    expect(await sendNewsletterConfirmation({ to: "a@b.com", locale: "es", ...URLS })).toBe(false);
  });
});
