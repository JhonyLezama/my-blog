/** Minutos de lectura a ~200 palabras/minuto, mínimo 1. */
export function readingMinutes(html: string): number {
  const text = html.replace(/<[^>]*>/g, " ").trim();
  const words = text ? text.split(/\s+/).length : 0;
  return Math.max(1, Math.ceil(words / 200));
}
