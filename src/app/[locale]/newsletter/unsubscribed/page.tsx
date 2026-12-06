import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { isNewsletterStatusOk } from "@/lib/newsletter-urls";
import { Breadcrumbs } from "@/components/breadcrumbs";

export default async function NewsletterUnsubscribedPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const { status } = await searchParams;
  const invalid = !isNewsletterStatusOk(status);
  const t = await getTranslations({ locale, namespace: "newsletter" });
  const tNav = await getTranslations({ locale, namespace: "nav" });
  const tBreadcrumbs = await getTranslations({ locale, namespace: "breadcrumbs" });
  const title = invalid ? t("invalidTitle") : t("unsubscribedTitle");

  return (
    <div className="mx-auto max-w-lg space-y-4 py-16 text-center">
      <Breadcrumbs
        ariaLabel={tBreadcrumbs("label")}
        items={[
          { label: tNav("home"), href: "/" },
          { label: tBreadcrumbs("newsletter") },
          { label: title },
        ]}
        className="flex justify-center"
      />
      <h1 className="font-display text-4xl">{title}</h1>
      <p className="font-ui text-sm text-muted">
        {invalid ? t("invalidBody") : t("unsubscribedBody")}
      </p>
      <Link
        href="/"
        className="inline-block rounded-full bg-olive px-5 py-2 font-ui text-sm text-white hover:opacity-90"
      >
        Aliento
      </Link>
    </div>
  );
}
