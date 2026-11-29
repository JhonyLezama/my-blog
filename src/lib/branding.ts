import type { SupabaseClient } from "@supabase/supabase-js";
import { mediaUrl } from "./media";

export interface SiteBranding {
  logoPath: string | null;
  faviconPath: string | null;
  logoUrl: string | null;
  faviconUrl: string | null;
}

const EMPTY_BRANDING: SiteBranding = {
  logoPath: null,
  faviconPath: null,
  logoUrl: null,
  faviconUrl: null,
};

export function resolveBrandingUrls(
  row: { logo_path?: string | null; favicon_path?: string | null } | null,
  baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
): SiteBranding {
  if (!row) return EMPTY_BRANDING;
  const logoPath = row.logo_path ?? null;
  const faviconPath = row.favicon_path ?? null;

  return {
    logoPath,
    faviconPath,
    logoUrl: logoPath && baseUrl ? mediaUrl(baseUrl, logoPath, "400") : null,
    faviconUrl:
      faviconPath && baseUrl ? mediaUrl(baseUrl, faviconPath, "400") : null,
  };
}

export async function fetchSiteBranding(
  supabase: SupabaseClient,
  baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
): Promise<SiteBranding> {
  try {
    const { data, error } = await supabase
      .from("site_settings")
      .select("logo_path, favicon_path")
      .eq("id", "default")
      .maybeSingle();

    if (error || !data) return EMPTY_BRANDING;
    return resolveBrandingUrls(
      data as { logo_path: string | null; favicon_path: string | null },
      baseUrl
    );
  } catch {
    return EMPTY_BRANDING;
  }
}
