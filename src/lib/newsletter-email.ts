import esMessages from "../../messages/es.json";
import enMessages from "../../messages/en.json";
import type { Locale } from "./i18n";

interface ConfirmationEmailInput {
  to: string;
  locale: Locale;
  confirmUrl: string;
  unsubscribeUrl: string;
}

const MESSAGES = { es: esMessages.newsletter, en: enMessages.newsletter };

function copyFor(locale: Locale) {
  const m = MESSAGES[locale];
  return {
    subject: m.emailSubject,
    heading: m.emailHeading,
    intro: m.emailIntro,
    confirm: m.emailConfirm,
    unsubscribe: m.emailUnsubscribe,
    footer: m.emailFooter,
  };
}

export async function sendNewsletterConfirmation({
  to,
  locale,
  confirmUrl,
  unsubscribeUrl,
}: ConfirmationEmailInput): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.NEWSLETTER_FROM_EMAIL;
  if (!apiKey || !from) return false;

  const copy = copyFor(locale);
  const text = [
    copy.heading,
    copy.intro,
    `${copy.confirm}: ${confirmUrl}`,
    `${copy.unsubscribe}: ${unsubscribeUrl}`,
    copy.footer,
  ].join("\n");
  const html = [
    `<h1>${copy.heading}</h1>`,
    `<p>${copy.intro}</p>`,
    `<p><a href="${confirmUrl}">${copy.confirm}</a></p>`,
    `<p><a href="${unsubscribeUrl}">${copy.unsubscribe}</a></p>`,
    `<p><small>${copy.footer}</small></p>`,
  ].join("");

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ to, from, subject: copy.subject, html, text }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
