import { getTranslations } from "next-intl/server";
import { requireAdminPage } from "@/lib/admin";
import { fetchSiteBranding } from "@/lib/branding";
import { BrandingEditor } from "@/components/admin/branding-editor";
import { Breadcrumbs } from "@/components/breadcrumbs";

export const dynamic = "force-dynamic";

export default async function AdminBrandingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const supabase = await requireAdminPage(locale);

  const [branding, tNav, tBreadcrumbs] = await Promise.all([
    fetchSiteBranding(supabase),
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "breadcrumbs" }),
  ]);

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <Breadcrumbs
            ariaLabel={tBreadcrumbs("label")}
            items={[
              { label: tNav("home"), href: "/" },
              { label: tNav("admin"), href: "/admin" },
              { label: tBreadcrumbs("branding") },
            ]}
          />
          <h1 className="font-display text-4xl">Identidad visual y Redes Sociales</h1>
          <p className="font-ui text-sm text-muted">
            Personaliza el logo, favicon y los enlaces oficiales a tus redes y canales de difusión.
          </p>
        </div>
      </div>

      <BrandingEditor
        initialLogoUrl={branding.logoUrl}
        initialLogoPath={branding.logoPath}
        initialFaviconUrl={branding.faviconUrl}
        initialFaviconPath={branding.faviconPath}
        initialSocials={branding.socials}
      />
    </section>
  );
}
