import { isLocale } from "./i18n";
import { newsletterStatusPath } from "./newsletter-urls";
import { newsletterTokenSchema } from "./newsletter-validation";
import { createClient } from "./supabase/server";

export type NewsletterAction = "confirm" | "unsubscribe";
type NewsletterResult = "ok" | "invalid";

function redirect(
  locale: "es" | "en",
  action: NewsletterAction,
  result: NewsletterResult
): Response {
  return new Response(null, {
    status: 307,
    headers: { Location: newsletterStatusPath(locale, action, result) },
  });
}

export async function handleNewsletterAction(
  request: Request,
  action: NewsletterAction
): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const rawLocale = params.get("locale") ?? "";
  const locale = isLocale(rawLocale) ? rawLocale : "es";
  const token = newsletterTokenSchema.safeParse(params.get("token") ?? "");

  if (!token.success) return redirect(locale, action, "invalid");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    action === "confirm" ? "newsletter_confirm" : "newsletter_unsubscribe",
    { p_token: token.data }
  );

  const expected = action === "confirm" ? "confirmed" : "unsubscribed";
  return redirect(locale, action, !error && data === expected ? "ok" : "invalid");
}
