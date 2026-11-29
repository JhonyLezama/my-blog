"use server";

import { createAdminClient } from "../../../lib/supabase/admin";
import { newsletterPath } from "../../../lib/newsletter-urls";
import { sendNewsletterConfirmation } from "../../../lib/newsletter-email";
import {
  isHoneypotFilled,
  newsletterSubscribeSchema,
} from "../../../lib/newsletter-validation";

type SubscribeResult = { ok: true } | { ok: false; error: string };

interface SubscribeInput {
  email: string;
  locale: string;
  source: string;
  website?: string;
}

interface SubscribeRow {
  confirm_token: string;
  unsubscribe_token: string;
  send_confirmation: boolean;
}

/**
 * Origen canónico del servidor. Nunca se deriva de Host/X-Forwarded-*: esos
 * headers viajan en el correo con tokens de confirmación y baja en la URL.
 */
function newsletterBaseUrl(): string | null {
  const raw = process.env.NEWSLETTER_SITE_URL;
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

export async function subscribeToNewsletter(input: SubscribeInput): Promise<SubscribeResult> {
  if (isHoneypotFilled(input.website)) return { ok: true };

  const parsed = newsletterSubscribeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidEmail" };

  const supabase = await createAdminClient();
  const { data, error } = await supabase.rpc("newsletter_subscribe", {
    p_email: parsed.data.email,
    p_locale: parsed.data.locale,
    p_source: parsed.data.source,
  });

  if (error) return { ok: false, error: "subscribeFailed" };

  const row = (Array.isArray(data) ? data[0] : data) as SubscribeRow | null;
  if (!row) return { ok: false, error: "subscribeFailed" };

  if (row.send_confirmation) {
    const base = newsletterBaseUrl();
    if (!base) {
      console.error("[newsletter] NEWSLETTER_SITE_URL no configurada");
      return { ok: true };
    }

    const sent = await sendNewsletterConfirmation({
      to: parsed.data.email,
      locale: parsed.data.locale,
      confirmUrl: `${base}${newsletterPath("confirm", parsed.data.locale, row.confirm_token)}`,
      unsubscribeUrl: `${base}${newsletterPath("unsubscribe", parsed.data.locale, row.unsubscribe_token)}`,
    });
    if (!sent) {
      console.error("[newsletter] confirmation email failed", { locale: parsed.data.locale });
    }
  }

  return { ok: true };
}
