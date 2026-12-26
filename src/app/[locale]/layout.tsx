import { Suspense } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { fraunces, inter, sourceSerif } from "@/fonts";
import { ThemeProvider } from "@/components/theme-provider";
import { SiteHeader } from "@/components/site-header";
import { LocaleAlternatesProvider } from "@/components/locale-alternates";
import { NewsletterFooter } from "@/components/newsletter-footer";
import { SocialLinks } from "@/components/social-links";
import { AccessToast } from "@/components/access-toast";
import { PageViewTracker } from "@/components/page-view-tracker";
import { defaultLocale, isLocale, locales } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { fetchSiteBranding } from "@/lib/branding";
import { OG_BRAND, OG_HEIGHT, OG_WIDTH, buildSiteOgImageUrl } from "@/lib/og";
import { resolveSiteOrigin } from "@/lib/site-url";
import "../globals.css";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = isLocale(rawLocale) ? rawLocale : defaultLocale;
  const supabase = await createClient();
  const branding = await fetchSiteBranding(supabase);
  const requestHeaders = await headers();
  const siteOrigin = resolveSiteOrigin({
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
    host: requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host"),
    protocol: requestHeaders.get("x-forwarded-proto"),
  });

  const brand = OG_BRAND[locale];
  const defaultTitle = `${brand.name} — ${brand.tagline}`;
  const description =
    locale === "en"
      ? "Reflections, testimonies and health advice from an Adventist perspective."
      : "Reflexiones, testimonios y consejos de salud desde la fe adventista.";
  const ogImageUrl = buildSiteOgImageUrl({ siteOrigin, locale });

  return {
    metadataBase: new URL(siteOrigin),
    title: {
      default: defaultTitle,
      template: "%s | Aliento",
    },
    description,
    openGraph: {
      type: "website",
      siteName: brand.name,
      locale: locale === "en" ? "en_US" : "es_ES",
      title: defaultTitle,
      description,
      url: `${siteOrigin}/${locale}`,
      images: [
        {
          url: ogImageUrl,
          width: OG_WIDTH,
          height: OG_HEIGHT,
          alt: defaultTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: defaultTitle,
      description,
      images: [ogImageUrl],
    },
    icons: branding.faviconUrl
      ? {
          icon: branding.faviconUrl,
          shortcut: branding.faviconUrl,
          apple: branding.faviconUrl,
        }
      : {
          icon: [
            { url: "/favicon.ico" },
            { url: "/favicon.svg", type: "image/svg+xml" },
          ],
          apple: "/icon.png",
        },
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

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let isAdmin = false;
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    isAdmin = profile?.role === "admin";
  }

  return (
    <html lang={locale} suppressHydrationWarning>
      <body
        className={`${fraunces.variable} ${sourceSerif.variable} ${inter.variable} flex min-h-screen flex-col bg-paper text-ink antialiased`}
      >
        <ThemeProvider>
          <NextIntlClientProvider messages={messages}>
            <LocaleAlternatesProvider>
              <PageViewTracker locale={locale} />
              <SiteHeader logoUrl={branding.logoUrl} isAdmin={isAdmin} isAuthenticated={Boolean(user)} />
              <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-10">{children}</main>
              <Suspense fallback={null}>
                <AccessToast />
              </Suspense>
              <NewsletterFooter locale={locale} />
              <footer className="border-t border-line py-8 text-center font-ui text-sm text-muted">
                <div className="mx-auto max-w-5xl px-5 flex flex-col items-center justify-center gap-4">
                  <SocialLinks socials={branding.socials} className="flex items-center justify-center gap-2" />
                  <p>
                    © {new Date().getFullYear()} Aliento —{" "}
                    {(messages.brand as { tagline: string }).tagline}
                  </p>
                </div>
              </footer>
            </LocaleAlternatesProvider>
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
