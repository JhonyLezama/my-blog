import type { Locale } from "./i18n";

/** Parámetros de la consulta pública de artículos. */
export interface PostQuery {
  locale: Locale;
  limit?: number;
  categorySlug?: string;
}

/** Construye los parámetros de consulta para la portada / listados. */
export function buildPostQuery({ locale, limit = 6 }: PostQuery) {
  return {
    locale,
    status: "published" as const,
    limit,
  };
}
