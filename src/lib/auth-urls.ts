import { isLocale, type Locale } from "./i18n";

/**
 * Normaliza el parámetro `next` para que siempre sea una ruta local con
 * prefijo de idioma. Así evitamos saltos extra por el middleware y
 * redirecciones externas del tipo `//evil.example`.
 */
export function normalizeNext(
  next: string | null | undefined,
  locale: Locale
): string {
  if (!next || !next.startsWith("/") || next === "/") {
    return `/${locale}`;
  }

  const firstSegment = next.split("/")[1];
  if (isLocale(firstSegment)) {
    return next;
  }

  return `/${locale}${next}`;
}

/** URL de retorno que Supabase usa tras autenticar con Google. */
export function buildOAuthRedirectTo(
  origin: string,
  locale: Locale,
  next: string | null | undefined
): string {
  const target = normalizeNext(next, locale);
  return `${origin}/${locale}/auth/callback?next=${encodeURIComponent(target)}`;
}

/** Página de error de autenticación, en el idioma del usuario. */
export function buildAuthErrorUrl(origin: string, locale: Locale): string {
  return `${origin}/${locale}/auth/auth-code-error`;
}

/**
 * Origin público detrás de un proxy. `next start` también rellena
 * x-forwarded-host en local, así que no basta como señal de HTTPS.
 */
export function publicBaseUrl(origin: string, headers: Headers): string {
  const url = new URL(origin);
  const first = (value: string | null) => value?.split(",")[0].trim();

  const forwardedHost = first(headers.get("x-forwarded-host"));
  const host = forwardedHost || url.host;
  const forwardedProto = first(headers.get("x-forwarded-proto"));
  const protocol =
    forwardedProto || (host !== url.host ? "https" : url.protocol.replace(":", ""));

  return `${protocol}://${host}`;
}

/**
 * Usa autenticación de Google OAuth únicamente cuando la app corre en Vercel
 * (producción); en local habilita acceso con correo y contraseña de Supabase.
 */
export function shouldUseGoogleAuth(
  env: Record<string, string | undefined> = process.env
): boolean {
  return env.VERCEL === "1";
}
