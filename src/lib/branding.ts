import type { SupabaseClient } from "@supabase/supabase-js";
import { mediaUrl } from "./media";

export interface SiteSocials {
  instagram: string | null;
  youtube: string | null;
  whatsapp: string | null;
  facebook: string | null;
  spotify: string | null;
}

export interface SiteBranding {
  logoPath: string | null;
  faviconPath: string | null;
  logoUrl: string | null;
  faviconUrl: string | null;
  socials: SiteSocials;
}

const EMPTY_SOCIALS: SiteSocials = {
  instagram: null,
  youtube: null,
  whatsapp: null,
  facebook: null,
  spotify: null,
};

const EMPTY_BRANDING: SiteBranding = {
  logoPath: null,
  faviconPath: null,
  logoUrl: null,
  faviconUrl: null,
  socials: EMPTY_SOCIALS,
};

export function resolveBrandingUrls(
  row: {
    logo_path?: string | null;
    favicon_path?: string | null;
    social_instagram?: string | null;
    social_youtube?: string | null;
    social_whatsapp?: string | null;
    social_facebook?: string | null;
    social_spotify?: string | null;
  } | null,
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
    socials: {
      instagram: row.social_instagram ?? null,
      youtube: row.social_youtube ?? null,
      whatsapp: row.social_whatsapp ?? null,
      facebook: row.social_facebook ?? null,
      spotify: row.social_spotify ?? null,
    },
  };
}

export async function fetchSiteBranding(
  supabase: SupabaseClient,
  baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
): Promise<SiteBranding> {
  try {
    const { data, error } = await supabase
      .from("site_settings")
      .select("logo_path, favicon_path, social_instagram, social_youtube, social_whatsapp, social_facebook, social_spotify")
      .eq("id", "default")
      .maybeSingle();

    if (error || !data) return EMPTY_BRANDING;
    return resolveBrandingUrls(
      data as {
        logo_path: string | null;
        favicon_path: string | null;
        social_instagram?: string | null;
        social_youtube?: string | null;
        social_whatsapp?: string | null;
        social_facebook?: string | null;
        social_spotify?: string | null;
      },
      baseUrl
    );
  } catch {
    return EMPTY_BRANDING;
  }
}
