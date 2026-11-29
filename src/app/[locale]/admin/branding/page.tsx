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
          <h1 className="font-display text-4xl mt-2">Identidad visual (Logo y Favicon)</h1>
          <p className="font-ui text-sm text-muted mt-1">
            Personaliza el isotipo y el ícono de pestaña de la página. El logo ya incluye texto en su propio diseño, por lo que se mostrará solo la imagen.
          </p>
        </div>
      </div>

      <BrandingEditor
        initialLogoUrl={branding.logoUrl}
        initialLogoPath={branding.logoPath}
        initialFaviconUrl={branding.faviconUrl}
        initialFaviconPath={branding.faviconPath}
      />
    </section>
  );
}
