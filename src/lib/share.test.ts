import { describe, expect, it } from "vitest";
import { buildShareLinks } from "./share";

const url = "https://aliento.blog/es/blog/descanso?ref=compartir#inicio";
const title = "Fe y salud: ¿cómo descansar?";

function links() {
  return Object.fromEntries(
    buildShareLinks({ url, title }).map((link) => [link.id, link.href])
  ) as Record<string, string>;
}

describe("buildShareLinks", () => {
  it("pone WhatsApp primero y comparte título y URL juntos", () => {
    const all = buildShareLinks({ url, title });
    expect(all[0].id).toBe("whatsapp");

    const whatsapp = new URL(all[0].href);
    expect(whatsapp.origin + whatsapp.pathname).toBe("https://wa.me/");
    expect(whatsapp.searchParams.get("text")).toBe(`${title} ${url}`);
  });

  it("comparte la URL en Facebook", () => {
    const facebook = new URL(links().facebook);
    expect(facebook.origin + facebook.pathname).toBe(
      "https://www.facebook.com/sharer/sharer.php"
    );
    expect(facebook.searchParams.get("u")).toBe(url);
  });

  it("comparte título y URL en X y Telegram", () => {
    const x = new URL(links().x);
    expect(x.origin).toBe("https://x.com");
    expect(x.pathname).toBe("/intent/post");
    expect(x.searchParams.get("text")).toBe(title);
    expect(x.searchParams.get("url")).toBe(url);

    const telegram = new URL(links().telegram);
    expect(telegram.searchParams.get("text")).toBe(title);
    expect(telegram.searchParams.get("url")).toBe(url);
  });

  it("prepara un correo con asunto y cuerpo", () => {
    const email = new URL(links().email);
    expect(email.protocol).toBe("mailto:");
    expect(email.searchParams.get("subject")).toBe(title);
    expect(email.searchParams.get("body")).toBe(`${title} ${url}`);
  });
});
