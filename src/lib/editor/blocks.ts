import { sanitizeArticleHtml, videoEmbedUrl } from "./sanitize";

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

interface GenericBlock {
  type?: string;
  props?: Record<string, unknown>;
  content?: unknown;
  children?: GenericBlock[];
}

function styledTextToHtml(node: {
  text?: string;
  styles?: Record<string, unknown>;
}): string {
  if (typeof node.text !== "string") return "";
  let html = escapeHtml(node.text).replace(/\n/g, "<br />");
  const styles = node.styles ?? {};
  if (styles.code) html = `<code>${html}</code>`;
  if (styles.strike) html = `<s>${html}</s>`;
  if (styles.underline) html = `<u>${html}</u>`;
  if (styles.italic) html = `<em>${html}</em>`;
  if (styles.bold) html = `<strong>${html}</strong>`;
  return html;
}

function inlineNodesToHtml(content: unknown): string {
  if (!Array.isArray(content)) return "";
  return content
    .map((raw) => {
      if (!raw || typeof raw !== "object") return "";
      const node = raw as {
        type?: string;
        text?: string;
        styles?: Record<string, unknown>;
        href?: string;
        content?: Array<{ text?: string; styles?: Record<string, unknown> }>;
      };
      if (node.type === "text") return styledTextToHtml(node);
      if (node.type === "link" && typeof node.href === "string") {
        const inner = Array.isArray(node.content)
          ? node.content.map(styledTextToHtml).join("")
          : "";
        return `<a href="${escapeHtml(node.href)}">${inner}</a>`;
      }
      return "";
    })
    .join("");
}

function renderTableCellContent(cell: unknown): string {
  if (Array.isArray(cell)) {
    return inlineNodesToHtml(cell);
  }
  if (cell && typeof cell === "object") {
    const record = cell as { type?: string; content?: unknown };
    if (record.type === "tableCell") {
      return inlineNodesToHtml(record.content);
    }
  }
  return "";
}

function renderTableBlock(block: GenericBlock): string {
  const content = block.content as
    | {
        type?: string;
        headerRows?: number;
        rows?: Array<{ cells?: unknown[] }>;
      }
    | undefined;

  if (!content || content.type !== "tableContent" || !Array.isArray(content.rows)) {
    return "";
  }

  const headerRows = Math.max(0, Number(content.headerRows ?? 0));
  const rows = content.rows;
  const theadRows = rows.slice(0, headerRows);
  const bodyRows = rows.slice(headerRows);

  const renderRow = (row: { cells?: unknown[] }, cellTag: "th" | "td") => {
    const cells = Array.isArray(row.cells) ? row.cells : [];
    const rendered = cells
      .map((cell) => {
        if (cell && typeof cell === "object" && !Array.isArray(cell)) {
          const record = cell as { type?: string; props?: Record<string, unknown>; content?: unknown };
          if (record.type === "tableCell") {
            const props = record.props ?? {};
            const attrs: string[] = [];
            const colspan = Number(props.colspan ?? 1);
            const rowspan = Number(props.rowspan ?? 1);
            if (Number.isFinite(colspan) && colspan > 1) attrs.push(` colspan="${colspan}"`);
            if (Number.isFinite(rowspan) && rowspan > 1) attrs.push(` rowspan="${rowspan}"`);
            return `<${cellTag}${attrs.join("")}>${renderTableCellContent(record)}</${cellTag}>`;
          }
        }
        return `<${cellTag}>${renderTableCellContent(cell)}</${cellTag}>`;
      })
      .join("");
    return `<tr>${rendered}</tr>`;
  };

  const thead = theadRows.length
    ? `<thead>${theadRows.map((row) => renderRow(row, "th")).join("")}</thead>`
    : "";
  const tbodySource = bodyRows.length ? bodyRows : headerRows === 0 ? rows : [];
  const tbody = tbodySource.length
    ? `<tbody>${tbodySource.map((row) => renderRow(row, "td")).join("")}</tbody>`
    : "";

  if (!thead && !tbody) return "";
  return `<div class="table-scroll"><table>${thead}${tbody}</table></div>`;
}

function renderBlockList(blocks: GenericBlock[]): string {
  const parts: string[] = [];
  let i = 0;

  while (i < blocks.length) {
    const block = blocks[i];
    const type = block?.type ?? "paragraph";

    if (type === "bulletListItem" || type === "numberedListItem" || type === "checkListItem") {
      const listTag = type === "numberedListItem" ? "ol" : "ul";
      const items: string[] = [];
      while (i < blocks.length && (blocks[i]?.type ?? "") === type) {
        const item = blocks[i];
        const inner = inlineNodesToHtml(item.content);
        const nested = Array.isArray(item.children) && item.children.length > 0
          ? renderBlockList(item.children)
          : "";
        items.push(`<li>${inner}${nested}</li>`);
        i += 1;
      }
      parts.push(`<${listTag}>${items.join("")}</${listTag}>`);
      continue;
    }

    const props = block.props ?? {};
    const childrenHtml =
      Array.isArray(block.children) && block.children.length > 0
        ? renderBlockList(block.children)
        : "";

    if (type === "verse") {
      parts.push(
        customBlockToHtml({
          type: "verse",
          props: {
            reference: String(props.reference ?? ""),
            text: String(props.text ?? ""),
          },
        }) ?? ""
      );
    } else if (type === "health") {
      parts.push(
        customBlockToHtml({
          type: "health",
          props: { text: String(props.text ?? "") },
        }) ?? ""
      );
    } else if (type === "video") {
      parts.push(
        customBlockToHtml({
          type: "video",
          props: {
            url: String(props.url ?? ""),
            caption: typeof props.caption === "string" ? props.caption : undefined,
          },
        }) ?? ""
      );
    } else if (type === "image") {
      const url = typeof props.url === "string" ? props.url : "";
      if (url) {
        const alt =
          typeof props.caption === "string" && props.caption.trim()
            ? props.caption
            : typeof props.name === "string"
              ? props.name
              : "";
        const caption =
          typeof props.caption === "string" && props.caption.trim()
            ? `<figcaption>${escapeHtml(props.caption)}</figcaption>`
            : "";
        parts.push(
          `<figure><img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" loading="lazy" />${caption}</figure>`
        );
      }
    } else if (type === "heading") {
      const rawLevel = Number(props.level ?? 2);
      const level = rawLevel <= 2 ? 2 : rawLevel === 3 ? 3 : 4;
      parts.push(`<h${level}>${inlineNodesToHtml(block.content)}</h${level}>`);
    } else if (type === "quote") {
      parts.push(`<blockquote><p>${inlineNodesToHtml(block.content)}</p></blockquote>`);
    } else if (type === "codeBlock") {
      parts.push(`<pre><code>${inlineNodesToHtml(block.content)}</code></pre>`);
    } else if (type === "table") {
      const tableHtml = renderTableBlock(block);
      if (tableHtml) parts.push(tableHtml);
    } else {
      const inner = inlineNodesToHtml(block.content);
      parts.push(`<p>${inner}</p>`);
    }

    if (childrenHtml) parts.push(childrenHtml);
    i += 1;
  }

  return parts.filter(Boolean).join("");
}

/**
 * Serializa un documento JSON de BlockNote en HTML limpio y seguro en el servidor
 * (útil para traducciones en lote sin instanciar el editor en el navegador).
 */
export function blocksToSafeHtml(contentJson: unknown): string {
  if (!Array.isArray(contentJson) || contentJson.length === 0) {
    return "<p></p>";
  }
  const rawHtml = renderBlockList(contentJson as GenericBlock[]);
  return sanitizeArticleHtml(rawHtml || "<p></p>") || "<p></p>";
}
