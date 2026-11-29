import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { fraunces, inter, sourceSerif } from "@/fonts";
import { ThemeProvider } from "@/components/theme-provider";
import { SiteHeader } from "@/components/site-header";
import { NewsletterFormSection } from "@/components/newsletter-form-section";
import { isLocale, locales } from "@/lib/i18n";
import "../globals.css";

export const metadata: Metadata = {
  title: {
    default: "Aliento — Fe, salud y vida cotidiana",
    template: "%s | Aliento",
  },
  description:
    "Reflexiones, testimonios y consejos de salud desde la fe adventista.",
};

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);

  const messages = await getMessages();

  return (
    <html lang={locale} suppressHydrationWarning>
      <body
        className={`${fraunces.variable} ${sourceSerif.variable} ${inter.variable} min-h-screen bg-paper text-ink antialiased`}
      >
        <ThemeProvider>
          <NextIntlClientProvider messages={messages}>
            <SiteHeader />
            <main className="mx-auto max-w-5xl px-5 py-10">{children}</main>
            <div className="mx-auto max-w-5xl px-5 pb-8">
              <NewsletterFormSection locale={locale} source="footer" />
            </div>
            <footer className="border-t border-line py-8 text-center font-ui text-sm text-muted">
              © {new Date().getFullYear()} Aliento —{" "}
              {(messages.brand as { tagline: string }).tagline}
            </footer>
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
