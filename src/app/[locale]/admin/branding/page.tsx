import { Link } from "@/i18n/navigation";
import { requireAdminPage } from "@/lib/admin";
import { fetchSiteBranding } from "@/lib/branding";
import { BrandingEditor } from "@/components/admin/branding-editor";

export const dynamic = "force-dynamic";

export default async function AdminBrandingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const supabase = await requireAdminPage(locale);

  const branding = await fetchSiteBranding(supabase);

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/admin"
            className="font-ui text-xs uppercase tracking-wider text-muted hover:text-ink transition-colors"
          >
            ← Volver al Panel
          </Link>
          <h1 className="font-display text-4xl mt-2">Identidad visual y Redes Sociales</h1>
          <p className="font-ui text-sm text-muted mt-1">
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
