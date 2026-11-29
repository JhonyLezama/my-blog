import type { Locale } from "./i18n";

type NewsletterAction = "confirm" | "unsubscribe";
type NewsletterResult = "ok" | "invalid";

export function newsletterPath(
  action: NewsletterAction,
  locale: Locale,
  token: string
): string {
  return `/api/newsletter/${action}?locale=${locale}&token=${encodeURIComponent(token)}`;
}

export function isNewsletterStatusOk(status: string | undefined): boolean {
  return status === "ok";
}

export function newsletterStatusPath(
  locale: Locale,
  action: NewsletterAction,
  result: NewsletterResult
): string {
  const page = action === "confirm" ? "confirmed" : "unsubscribed";
  return `/${locale}/newsletter/${page}?status=${result}`;
}
