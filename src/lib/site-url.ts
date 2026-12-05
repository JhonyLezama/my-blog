/**
 * Resuelve el origen absoluto del sitio para enlaces que deben funcionar
 * incluso sin JavaScript (compartir, correo, etc.).
 *
 * Prioriza `NEXT_PUBLIC_SITE_URL`; si no está configurado, usa el host de la
 * petición. En localhost usa `http`; en dominios públicos, `https`.
 */
export function resolveSiteOrigin(options: {
  siteUrl?: string | null;
  host?: string | null;
  protocol?: string | null;
}): string {
  const configured = options.siteUrl?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  const host = options.host?.trim();
  if (!host) {
    return "http://localhost:3000";
  }

  const protocol =
    options.protocol?.trim() ||
    (/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host) ? "http" : "https");

  return `${protocol}://${host}`;
}
