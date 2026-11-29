import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const example = readFileSync(resolve(process.cwd(), ".env.local.example"), "utf8");
const dns = readFileSync(resolve(process.cwd(), "docs/newsletter-dns.md"), "utf8");

describe("configuracion de newsletter", () => {
  it("documenta las variables y los registros DNS", () => {
    expect(example).toContain("RESEND_API_KEY=");
    expect(example).toContain("NEWSLETTER_FROM_EMAIL=");
    expect(dns).toContain("SPF");
    expect(dns).toContain("DKIM");
    expect(dns).toContain("resend.com");
  });
});
