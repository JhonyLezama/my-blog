"use server";

import { headers } from "next/headers";
import { createClient } from "../../../lib/supabase/server";
import { publicBaseUrl } from "../../../lib/auth-urls";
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

export async function subscribeToNewsletter(input: SubscribeInput): Promise<SubscribeResult> {
  if (isHoneypotFilled(input.website)) return { ok: true };

  const parsed = newsletterSubscribeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidEmail" };

  const requestHeaders = await headers();
  const base = publicBaseUrl(
    `http://${requestHeaders.get("host") ?? "localhost:3000"}`,
    requestHeaders
  );

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("newsletter_subscribe", {
    p_email: parsed.data.email,
    p_locale: parsed.data.locale,
    p_source: parsed.data.source,
  });

  if (error) return { ok: false, error: "subscribeFailed" };

  const row = (Array.isArray(data) ? data[0] : data) as SubscribeRow | null;
  if (!row) return { ok: false, error: "subscribeFailed" };

  if (row.send_confirmation) {
    await sendNewsletterConfirmation({
      to: parsed.data.email,
      locale: parsed.data.locale,
      confirmUrl: `${base}${newsletterPath("confirm", parsed.data.locale, row.confirm_token)}`,
      unsubscribeUrl: `${base}${newsletterPath("unsubscribe", parsed.data.locale, row.unsubscribe_token)}`,
    });
  }

  return { ok: true };
}
