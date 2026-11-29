import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { fraunces, inter, sourceSerif } from "@/fonts";
import { ThemeProvider } from "@/components/theme-provider";
import { SiteHeader } from "@/components/site-header";
import { NewsletterFooter } from "@/components/newsletter-footer";
import { isLocale, locales } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { fetchSiteBranding } from "@/lib/branding";
import "../globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const supabase = await createClient();
  const branding = await fetchSiteBranding(supabase);

  return {
    title: {
      default: "Aliento — Fe, salud y vida cotidiana",
      template: "%s | Aliento",
    },
    description:
      "Reflexiones, testimonios y consejos de salud desde la fe adventista.",
    icons: branding.faviconUrl
      ? {
          icon: branding.faviconUrl,
          shortcut: branding.faviconUrl,
          apple: branding.faviconUrl,
        }
      : undefined,
  };
}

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
  const supabase = await createClient();
  const branding = await fetchSiteBranding(supabase);

  return (
    <html lang={locale} suppressHydrationWarning>
      <body
        className={`${fraunces.variable} ${sourceSerif.variable} ${inter.variable} min-h-screen bg-paper text-ink antialiased`}
      >
        <ThemeProvider>
          <NextIntlClientProvider messages={messages}>
            <SiteHeader logoUrl={branding.logoUrl} />
            <main className="mx-auto max-w-5xl px-5 py-10">{children}</main>
            <NewsletterFooter locale={locale} />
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
