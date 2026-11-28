import { z } from "zod";

export const newsletterSubscribeSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  locale: z.enum(["es", "en"]),
  source: z.enum(["home", "footer"]),
});

export const newsletterTokenSchema = z.string().uuid();

export function isHoneypotFilled(value: string | undefined): boolean {
  return Boolean(value?.trim());
}
