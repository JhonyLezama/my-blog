import { videoEmbedUrl } from "./sanitize";

export interface VerseBlock {
  type: "verse";
  props: { reference: string; text: string };
}
export interface HealthBlock {
  type: "health";
  props: { text: string };
}
export interface VideoBlock {
  type: "video";
  props: { url: string; caption?: string };
}
export type CustomBlock = VerseBlock | HealthBlock | VideoBlock;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Convierte un bloque personalizado en HTML semántico y seguro. */
export function customBlockToHtml(block: CustomBlock): string | null {
  switch (block.type) {
    case "verse":
      return `<aside class="prose-verse"><p>${escapeHtml(block.props.text)}</p><cite>${escapeHtml(block.props.reference)}</cite></aside>`;
    case "health":
      return `<aside class="prose-health"><p>${escapeHtml(block.props.text)}</p></aside>`;
    case "video": {
      const embed = videoEmbedUrl(block.props.url);
      if (!embed) return null;
      const caption = block.props.caption
        ? `<figcaption>${escapeHtml(block.props.caption)}</figcaption>`
        : "";
      return `<figure class="prose-video"><iframe src="${embed}" title="Vídeo" loading="lazy" allowfullscreen></iframe>${caption}</figure>`;
    }
  }
}
