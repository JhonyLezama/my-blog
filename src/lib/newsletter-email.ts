import type { Locale } from "./i18n";

interface ConfirmationEmailInput {
  to: string;
  locale: Locale;
  confirmUrl: string;
  unsubscribeUrl: string;
}

const COPY = {
  es: {
    subject: "Confirma tu suscripción a Aliento",
    heading: "Confirma tu suscripción",
    intro: "Gracias por suscribirte a la newsletter de Aliento. Confirma tu correo para recibirla.",
    confirm: "Confirmar suscripción",
    unsubscribe: "Darse de baja",
    footer: "Recibiste este correo porque pediste suscribirte a Aliento.",
  },
  en: {
    subject: "Confirm your Aliento subscription",
    heading: "Confirm your subscription",
    intro: "Thanks for subscribing to Aliento. Confirm your address to receive the newsletter.",
    confirm: "Confirm subscription",
    unsubscribe: "Unsubscribe",
    footer: "You received this email because you asked to subscribe to Aliento.",
  },
} as const;

export async function sendNewsletterConfirmation({
  to,
  locale,
  confirmUrl,
  unsubscribeUrl,
}: ConfirmationEmailInput): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.NEWSLETTER_FROM_EMAIL;
  if (!apiKey || !from) return false;

  const copy = COPY[locale];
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
