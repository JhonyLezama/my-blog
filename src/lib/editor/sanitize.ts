import sanitizeHtml from "sanitize-html";

const BLOCK_CLASSES = ["prose-verse", "prose-health", "prose-video", "table-scroll"];

const ALLOWED_TAGS = [
  "p", "br", "strong", "em", "b", "i", "u", "h2", "h3", "h4",
  "ul", "ol", "li", "blockquote", "code", "pre", "a", "img",
  "figure", "figcaption", "aside", "iframe", "cite", "div",
  "table", "thead", "tbody", "tr", "th", "td", "colgroup", "col",
];

/** Convierte una URL de vídeo permitida en su URL de incrustación. */
export function videoEmbedUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;

  const host = url.hostname.replace(/^www\./, "");
  const youtubeId = (id: string | null): string | null =>
    id && /^[A-Za-z0-9_-]{6,}$/.test(id) ? id : null;

  if (host === "youtu.be") {
    const id = youtubeId(url.pathname.slice(1).split("/")[0]);
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }

  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") {
      const id = youtubeId(url.searchParams.get("v"));
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    const match = url.pathname.match(/^\/(?:embed|shorts)\/([A-Za-z0-9_-]{6,})/);
    return match ? `https://www.youtube-nocookie.com/embed/${match[1]}` : null;
  }

  if (host === "vimeo.com") {
    const match = url.pathname.match(/^\/(\d+)/);
    return match ? `https://player.vimeo.com/video/${match[1]}` : null;
  }

  return null;
}

/**
 * BlockNote exporta los bloques de imagen como un `<p>` con el carácter de
 * reemplazo de objeto (U+FFFC) justo antes de la etiqueta `<img>`. Se elimina
 * al guardar y también al renderizar para limpiar artículos ya publicados.
 */
export function stripEditorPlaceholders(html: string): string {
  return html
    .replace(/<p[^>]*>\s*\uFFFC\s*<\/p>/gi, "")
    .replace(/\uFFFC/g, "");
}

/**
 * Envuelve las tablas en un contenedor con scroll horizontal para evitar que
 * tablas con muchas columnas rompan el diseño en móvil.
 */
export function wrapTablesForScroll(html: string): string {
  const placeholders: string[] = [];
  const protectedHtml = html.replace(
    /<div class="table-scroll">\s*<table\b[\s\S]*?<\/table>\s*<\/div>/gi,
    (match) => {
      const token = `__WRAPPED_TABLE_${placeholders.length}__`;
      placeholders.push(match);
      return token;
    }
  );
  const wrapped = protectedHtml.replace(
    /<table\b[\s\S]*?<\/table>/gi,
    (table) => `<div class="table-scroll">${table}</div>`
  );
  return wrapped.replace(/__WRAPPED_TABLE_(\d+)__/g, (_, i) => placeholders[Number(i)] ?? "");
}

/** Saneamiento estricto del HTML almacenado en `content_html`. */
export function sanitizeArticleHtml(html: string): string {
  let clean = sanitizeHtml(stripEditorPlaceholders(html), {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ["href", "title", "target", "rel"],
      img: ["src", "alt", "width", "height", "loading", "data-text-alignment"],
      iframe: ["src", "title", "allow", "allowfullscreen", "loading", "width", "height"],
      th: ["colspan", "rowspan", "scope", "colwidth"],
      td: ["colspan", "rowspan", "colwidth"],
      col: ["width"],
      "*": ["class", "data-text-alignment"],
    },
    allowedClasses: { "*": BLOCK_CLASSES },
    allowedSchemes: ["http", "https"],
    allowedIframeHostnames: ["www.youtube-nocookie.com", "player.vimeo.com"],
    transformTags: {
      a: sanitizeHtml.simpleTransform(
        "a",
        { rel: "noopener noreferrer", target: "_blank" },
        true
      ),
    },
  });
  clean = clean.replace(
    /\sdata-text-alignment="(?!left|center|right|justify")[^"]*"/g,
    ""
  );
  return wrapTablesForScroll(clean);
}
