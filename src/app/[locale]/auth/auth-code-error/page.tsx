import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { Breadcrumbs } from "@/components/breadcrumbs";

export default async function AuthCodeErrorPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const tNav = await getTranslations({ locale, namespace: "nav" });
  const tBreadcrumbs = await getTranslations({ locale, namespace: "breadcrumbs" });

  return (
    <div className="mx-auto max-w-lg space-y-4 py-16 text-center">
      <Breadcrumbs
        ariaLabel={tBreadcrumbs("label")}
        items={[
          { label: tNav("home"), href: "/" },
          { label: tNav("signIn"), href: "/auth/signin" },
          { label: tBreadcrumbs("authError") },
        ]}
        className="flex justify-center"
      />
      <h1 className="font-display text-4xl">No se pudo completar el acceso</h1>
      <p className="font-ui text-sm text-muted">
        El enlace de acceso con Google ha caducado o ya se ha usado. Inténtalo de nuevo.
      </p>
      <Link
        href="/auth/signin"
        className="inline-block rounded-full bg-olive px-5 py-2 font-ui text-sm text-white hover:opacity-90"
      >
        Volver a intentar
      </Link>
    </div>
  );
}
