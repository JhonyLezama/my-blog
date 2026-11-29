import type { Locale } from "../i18n";
import { readingMinutes } from "../reading-time";
import { stripEditorPlaceholders } from "./sanitize";

export interface PreviewInput {
  title: string;
  contentHtml: string;
  categoryName: string;
  locale: Locale;
  scheduledFor?: string | null;
  audioUrl?: string | null;
  audioTitle?: string | null;
}

/** Datos de la vista previa, iguales a los de la página pública del artículo. */
export function buildPreviewProps(input: PreviewInput) {
  const html = stripEditorPlaceholders(input.contentHtml);
  return {
    title: input.title.trim(),
    html,
    minutes: readingMinutes(html),
    date: input.scheduledFor
      ? new Date(input.scheduledFor).toLocaleDateString(input.locale)
      : "",
    category: input.categoryName,
    locale: input.locale,
    audioUrl: input.audioUrl ?? null,
    audioTitle: input.audioTitle ?? null,
  };
}
