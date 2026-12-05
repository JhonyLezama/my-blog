import { slugify } from "@/lib/slug";

export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface ParsedArticleToc {
  html: string;
  headings: TocItem[];
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  laquo: "«",
  raquo: "»",
  ndash: "–",
  mdash: "—",
  hellip: "…",
};

/** Decodifica entidades HTML básicas para mostrar texto limpio en el índice. */
export function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (full, entity: string) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : full;
    }
    if (entity.startsWith("#")) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : full;
    }
    return NAMED_ENTITIES[entity] ?? full;
  });
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function sanitizeExistingId(raw: string): string {
  return raw.trim().replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
}

function nextUniqueId(base: string, used: Set<string>): string {
  const root = base || "section";
  if (!used.has(root)) {
    used.add(root);
    return root;
  }
  let suffix = 2;
  while (used.has(`${root}-${suffix}`)) suffix += 1;
  const unique = `${root}-${suffix}`;
  used.add(unique);
  return unique;
}

/**
 * Extrae los encabezados `<h2>` y `<h3>` del HTML del artículo, les asigna
 * atributos `id` únicos si no los tienen, y devuelve tanto el HTML anotado
 * como la lista de secciones para el índice.
 */
export function extractTableOfContents(html: string): ParsedArticleToc {
  if (!html) return { html: "", headings: [] };

  const headings: TocItem[] = [];
  const usedIds = new Set<string>();

  const processedHtml = html.replace(
    /<h([23])(\s[^>]*)?>([\s\S]*?)<\/h\1>/gi,
    (match, levelStr: string, rawAttrs: string | undefined, innerHtml: string) => {
      const text = stripTags(innerHtml);
      if (!text) return match;

      const attrs = rawAttrs ?? "";
      const idMatch = attrs.match(/\sid=(["'])(.*?)\1/i);
      const existingId = idMatch ? sanitizeExistingId(idMatch[2]) : "";
      const candidate = existingId || slugify(text) || `section-${headings.length + 1}`;
      const id = nextUniqueId(candidate, usedIds);

      const level = levelStr === "3" ? 3 : 2;
      headings.push({ id, text, level });

      const cleanedAttrs = attrs.replace(/\sid=(["'])(.*?)\1/i, "");
      return `<h${levelStr}${cleanedAttrs} id="${id}">${innerHtml}</h${levelStr}>`;
    }
  );

  return { html: processedHtml, headings };
}

export interface ReadingProgressInput {
  /** Posición superior del contenedor del artículo respecto al viewport (getBoundingClientRect().top). */
  elementTop: number;
  /** Altura total del contenedor del artículo en píxeles. */
  elementHeight: number;
  /** Altura visible del viewport en píxeles. */
  viewportHeight: number;
}

/**
 * Calcula el porcentaje de lectura (0..100) en función del desplazamiento
 * sobre el cuerpo del artículo, ignorando comentarios o pie de página.
 */
export function computeReadingProgress({
  elementTop,
  elementHeight,
  viewportHeight,
}: ReadingProgressInput): number {
  if (elementHeight <= 0 || viewportHeight <= 0) return 0;

  // Empieza a avanzar cuando la parte superior del cuerpo entra en la zona cómoda de lectura
  // y alcanza el 100% cuando el final del cuerpo alcanza la zona inferior-media del viewport.
  const startAnchor = viewportHeight * 0.25;
  const endAnchor = viewportHeight * 0.75;
  const scrollableDistance = elementHeight - (endAnchor - startAnchor);

  if (scrollableDistance <= 0) {
    return elementTop <= startAnchor ? 100 : 0;
  }

  const progressed = startAnchor - elementTop;
  const ratio = Math.min(1, Math.max(0, progressed / scrollableDistance));
  return Math.round(ratio * 100);
}

export interface HeadingPosition {
  id: string;
  top: number;
}

/**
 * Determina el ID de la sección actualmente activa según la posición vertical
 * de los encabezados respecto al viewport.
 */
export function findActiveHeadingId(
  positions: HeadingPosition[],
  threshold = 130
): string | null {
  let activeId: string | null = null;
  for (const item of positions) {
    if (item.top <= threshold) {
      activeId = item.id;
    } else {
      break;
    }
  }
  return activeId;
}
