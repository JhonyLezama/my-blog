/** Tipos y borradores vacíos compartidos entre el panel (server) y el editor (client). */

export type EditorLocale = "es" | "en";

export interface EditorTranslation {
  locale: EditorLocale;
  title: string;
  slug: string;
  excerpt: string;
  contentJson: unknown;
  contentHtml: string;
  seoTitle: string;
  seoDescription: string;
  isPublished: boolean;
  audioPath?: string | null;
  audioTitle?: string | null;
}

export interface EditorInitialData {
  id?: string;
  status: string;
  categoryId: string | null;
  featured?: boolean;
  scheduledFor: string | null;
  categories: Array<{ id: string; name_es: string; name_en: string }>;
  translations: Record<EditorLocale, EditorTranslation>;
}

export function emptyTranslation(locale: EditorLocale): EditorTranslation {
  return {
    locale,
    title: "",
    slug: "",
    excerpt: "",
    contentJson: [{ type: "paragraph" }],
    contentHtml: "<p></p>",
    seoTitle: "",
    seoDescription: "",
    isPublished: false,
    audioPath: null,
    audioTitle: null,
  };
}

export function emptyTranslations(): Record<EditorLocale, EditorTranslation> {
  return { es: emptyTranslation("es"), en: emptyTranslation("en") };
}
