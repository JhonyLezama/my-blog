import { useTranslations } from "next-intl";
import type { Locale } from "../lib/i18n";
import { NewsletterForm } from "./newsletter-form";

interface NewsletterFormSectionProps {
  locale: Locale;
  source: "home" | "footer";
}

export function NewsletterFormSection({ locale, source }: NewsletterFormSectionProps) {
  const t = useTranslations("newsletter");

  return (
    <section className="space-y-4 rounded-xl border border-line bg-surface p-5 sm:p-6">
      <div className="space-y-1">
        <h2 className="font-display text-2xl">{t("title")}</h2>
        <p className="font-ui text-sm leading-relaxed text-muted">{t("description")}</p>
      </div>
      <NewsletterForm
        locale={locale}
        source={source}
        labels={{
          emailLabel: t("emailLabel"),
          placeholder: t("placeholder"),
          submit: t("submit"),
          submitting: t("submitting"),
          success: t("success"),
          error: t("error"),
          honeypot: t("honeypot"),
        }}
      />
    </section>
  );
}
