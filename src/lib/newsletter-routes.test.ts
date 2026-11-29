import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("./supabase/server", () => ({ createClient: async () => ({ rpc }) }));

import { GET as confirmGET } from "../app/api/newsletter/confirm/route";
import { GET as unsubscribeGET } from "../app/api/newsletter/unsubscribe/route";

const TOKEN = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockResolvedValue({ data: "confirmed", error: null });
});

function location(response: Response): string | null {
  return response.headers.get("location");
}

describe("rutas de newsletter", () => {
  it("confirma con token valido y respeta el idioma", async () => {
    const response = await confirmGET(
      new Request(`http://localhost/api/newsletter/confirm?locale=en&token=${TOKEN}`)
    );
    expect(response.status).toBe(307);
    expect(location(response)).toBe("/en/newsletter/confirmed?status=ok");
    expect(rpc).toHaveBeenCalledWith("newsletter_confirm", { p_token: TOKEN });
  });

  it("token invalido no ejecuta la funcion", async () => {
    const response = await confirmGET(
      new Request("http://localhost/api/newsletter/confirm?locale=es&token=not-a-uuid")
    );
    expect(location(response)).toBe("/es/newsletter/confirmed?status=invalid");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("locale ausente usa es", async () => {
    const response = await confirmGET(
      new Request(`http://localhost/api/newsletter/confirm?token=${TOKEN}`)
    );
    expect(location(response)).toBe("/es/newsletter/confirmed?status=ok");
  });

  it("token inexistente redirige a invalid", async () => {
    rpc.mockResolvedValueOnce({ data: "not_found", error: null });
    const response = await confirmGET(
      new Request(`http://localhost/api/newsletter/confirm?locale=es&token=${TOKEN}`)
    );
    expect(location(response)).toBe("/es/newsletter/confirmed?status=invalid");
  });

  it("confirmar una baja no reactiva", async () => {
    rpc.mockResolvedValueOnce({ data: "unsubscribed", error: null });
    const response = await confirmGET(
      new Request(`http://localhost/api/newsletter/confirm?locale=es&token=${TOKEN}`)
    );
    expect(location(response)).toBe("/es/newsletter/confirmed?status=invalid");
  });

  it("baja repetida es idempotente", async () => {
    rpc.mockResolvedValueOnce({ data: "unsubscribed", error: null });
    const response = await unsubscribeGET(
      new Request(`http://localhost/api/newsletter/unsubscribe?locale=es&token=${TOKEN}`)
    );
    expect(location(response)).toBe("/es/newsletter/unsubscribed?status=ok");
    expect(rpc).toHaveBeenCalledWith("newsletter_unsubscribe", { p_token: TOKEN });
  });
});
