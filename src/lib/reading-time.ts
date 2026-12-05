const WORDS_PER_MINUTE = 200;
const FIRST_IMAGE_SECONDS = 12;
const MIN_IMAGE_SECONDS = 3;

/** Quita scripts, estilos y comentarios HTML para no contarlos como lectura. */
function visibleHtml(html: string): string {
  return html
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
}

/** Cuenta palabras reales, incluyendo acentos y palabras con apóstrofos. */
function countWords(html: string): number {
  const text = visibleHtml(html)
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z0-9]+;|&#\d+;/gi, " ");
  return (text.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) ?? []).length;
}

/** Tiempo por imágenes con el criterio de Medium: 12 s, 11 s… hasta 3 s. */
function imageSeconds(html: string): number {
  const images = visibleHtml(html).match(/<img\b[^>]*>/gi)?.length ?? 0;
  let total = 0;
  for (let index = 0; index < images; index += 1) {
    total += Math.max(MIN_IMAGE_SECONDS, FIRST_IMAGE_SECONDS - index);
  }
  return total;
}

/**
 * Minutos de lectura a ~200 palabras/minuto, más el tiempo de las imágenes.
 * Se redondea hacia arriba y siempre se muestra al menos 1 minuto.
 */
export function readingMinutes(html: string): number {
  const minutes = countWords(html) / WORDS_PER_MINUTE + imageSeconds(html) / 60;
  return Math.max(1, Math.ceil(minutes));
}
