import type { Locale } from "@/lib/i18n";
import { slugify } from "@/lib/slug";
import { translateWithDeepL, type TranslateBatchOptions } from "./deepl";

export type InlineStyles = Record<string, unknown>;

export interface StyledTextNode {
  type: "text";
  text: string;
  styles?: InlineStyles;
}

export interface LinkInlineNode {
  type: "link";
  href: string;
  content: StyledTextNode[];
}

export type BlockNoteInlineNode = StyledTextNode | LinkInlineNode | Record<string, unknown>;

export interface BlockNoteBlock {
  id?: string;
  type: string;
  props?: Record<string, unknown>;
  content?: unknown;
  children?: BlockNoteBlock[];
}

export interface InlineSerialization {
  html: string;
  links: string[];
  extraStyles: InlineStyles[];
}

export interface ArticleDraftSource {
  title: string;
  excerpt?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  contentJson: unknown;
}

export interface TranslatedArticleDraft {
  title: string;
  slug: string;
  excerpt: string;
  seoTitle: string;
  seoDescription: string;
  contentJson: BlockNoteBlock[];
}

export type BatchTranslator = (
  texts: string[],
  options: { tagHandling?: "html"; ignoreTags?: string[] }
) => Promise<string[]>;

const IMAGE_FILENAME_RE = /\.(?:jpe?g|png|webp|avif|gif|svg)$/i;

function escapeXmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function unescapeXmlText(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_m, dec: string) =>
      String.fromCodePoint(parseInt(dec, 10))
    )
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}

function extractExtraStyles(styles?: InlineStyles): InlineStyles | null {
  if (!styles) return null;
  const extra: InlineStyles = {};
  for (const [key, value] of Object.entries(styles)) {
    if (
      key === "bold" ||
      key === "italic" ||
      key === "underline" ||
      key === "strike" ||
      key === "code"
    ) {
      continue;
    }
    if (value !== undefined && value !== null && value !== false && value !== "") {
      extra[key] = value;
    }
  }
  return Object.keys(extra).length > 0 ? extra : null;
}

function wrapStyledText(
  text: string,
  styles: InlineStyles | undefined,
  extraStyles: InlineStyles[]
): string {
  let out = escapeXmlText(text);
  if (!styles) return out;

  const extra = extractExtraStyles(styles);
  if (extra) {
    const idx = extraStyles.length;
    extraStyles.push(extra);
    out = `<span data-s="${idx}">${out}</span>`;
  }
  if (styles.code) out = `<code>${out}</code>`;
  if (styles.strike) out = `<s>${out}</s>`;
  if (styles.underline) out = `<u>${out}</u>`;
  if (styles.italic) out = `<i>${out}</i>`;
  if (styles.bold) out = `<b>${out}</b>`;
  return out;
}

/**
 * Serializa el arreglo `content` inline de un bloque BlockNote a HTML compacto
 * para que DeepL conserve negritas, cursivas, enlaces y estilos de color.
 */
export function inlineContentToTagHtml(nodes: unknown[]): InlineSerialization {
  const links: string[] = [];
  const extraStyles: InlineStyles[] = [];
  const parts: string[] = [];

  for (const raw of nodes) {
    if (!raw || typeof raw !== "object") continue;
    const node = raw as BlockNoteInlineNode;
    if (node.type === "text" && typeof node.text === "string") {
      parts.push(
        wrapStyledText(
          node.text,
          node.styles as InlineStyles | undefined,
          extraStyles
        )
      );
    } else if (
      node.type === "link" &&
      typeof node.href === "string" &&
      Array.isArray(node.content)
    ) {
      const linkIdx = links.length;
      links.push(node.href);
      const inner = node.content
        .map((child) =>
          child && typeof child.text === "string"
            ? wrapStyledText(child.text, child.styles, extraStyles)
            : ""
        )
        .join("");
      parts.push(`<a data-l="${linkIdx}">${inner}</a>`);
    }
  }

  return { html: parts.join(""), links, extraStyles };
}

interface StyleFrame {
  tag: string;
  linkIdx?: number;
  styleIdx?: number;
}

function framesToStyles(
  frames: StyleFrame[],
  extraStyles: InlineStyles[]
): InlineStyles {
  const styles: InlineStyles = {};
  for (const frame of frames) {
    if (frame.tag === "b" || frame.tag === "strong") styles.bold = true;
    else if (frame.tag === "i" || frame.tag === "em") styles.italic = true;
    else if (frame.tag === "u") styles.underline = true;
    else if (frame.tag === "s" || frame.tag === "del") styles.strike = true;
    else if (frame.tag === "code") styles.code = true;
    else if (
      frame.tag === "span" &&
      frame.styleIdx !== undefined &&
      extraStyles[frame.styleIdx]
    ) {
      Object.assign(styles, extraStyles[frame.styleIdx]);
    }
  }
  return styles;
}

function pushStyledNode(
  target: StyledTextNode[],
  text: string,
  styles: InlineStyles
) {
  if (!text) return;
  const hasStyles = Object.keys(styles).length > 0;
  const prev = target[target.length - 1];
  if (
    prev &&
    JSON.stringify(prev.styles ?? {}) === JSON.stringify(hasStyles ? styles : {})
  ) {
    prev.text += text;
    return;
  }
  target.push(hasStyles ? { type: "text", text, styles } : { type: "text", text });
}

/** Reconstruye los nodos inline de BlockNote a partir del HTML devuelto por DeepL. */
export function tagHtmlToInlineContent(
  html: string,
  meta: Pick<InlineSerialization, "links" | "extraStyles">
): BlockNoteInlineNode[] {
  const result: BlockNoteInlineNode[] = [];
  const stack: StyleFrame[] = [];
  const tokenRe = /(<\/?[a-zA-Z0-9]+(?:\s+[^>]*)?>)/g;

  let currentLinkIdx: number | null = null;
  let linkBuffer: StyledTextNode[] = [];

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(html)) !== null) {
    if (match.index > lastIndex) {
      const rawText = unescapeXmlText(html.slice(lastIndex, match.index));
      const styles = framesToStyles(stack, meta.extraStyles);
      if (currentLinkIdx !== null) {
        pushStyledNode(linkBuffer, rawText, styles);
      } else {
        pushStyledNode(result as StyledTextNode[], rawText, styles);
      }
    }
    lastIndex = match.index + match[0].length;

    const token = match[0];
    const closingMatch = /^<\/([a-zA-Z0-9]+)\s*>$/.exec(token);
    if (closingMatch) {
      const tag = closingMatch[1].toLowerCase();
      for (let i = stack.length - 1; i >= 0; i -= 1) {
        if (stack[i].tag === tag) {
          const [removed] = stack.splice(i, 1);
          if (removed.tag === "a" && currentLinkIdx !== null) {
            const href = meta.links[currentLinkIdx] ?? "";
            if (linkBuffer.length > 0) {
              result.push({ type: "link", href, content: linkBuffer });
            }
            currentLinkIdx = null;
            linkBuffer = [];
          }
          break;
        }
      }
      continue;
    }

    const openMatch = /^<([a-zA-Z0-9]+)(\s+[^>]*)?>$/.exec(token);
    if (!openMatch) continue;
    const tag = openMatch[1].toLowerCase();
    const attrs = openMatch[2] ?? "";

    if (tag === "br") {
      const styles = framesToStyles(stack, meta.extraStyles);
      if (currentLinkIdx !== null) {
        pushStyledNode(linkBuffer, "\n", styles);
      } else {
        pushStyledNode(result as StyledTextNode[], "\n", styles);
      }
      continue;
    }

    if (tag === "a") {
      const idxMatch = /data-l=["']?(\d+)["']?/i.exec(attrs);
      const linkIdx = idxMatch ? Number(idxMatch[1]) : 0;
      currentLinkIdx = linkIdx;
      linkBuffer = [];
      stack.push({ tag, linkIdx });
    } else if (tag === "span") {
      const idxMatch = /data-s=["']?(\d+)["']?/i.exec(attrs);
      const styleIdx = idxMatch ? Number(idxMatch[1]) : undefined;
      stack.push({ tag, styleIdx });
    } else {
      stack.push({ tag });
    }
  }

  if (lastIndex < html.length) {
    const tailText = unescapeXmlText(html.slice(lastIndex));
    const styles = framesToStyles(stack, meta.extraStyles);
    if (currentLinkIdx !== null) {
      pushStyledNode(linkBuffer, tailText, styles);
    } else {
      pushStyledNode(result as StyledTextNode[], tailText, styles);
    }
  }

  if (currentLinkIdx !== null && linkBuffer.length > 0) {
    const href = meta.links[currentLinkIdx] ?? "";
    result.push({ type: "link", href, content: linkBuffer });
  }

  return result;
}

interface PlainTask {
  text: string;
  apply: (translated: string) => void;
}

interface RichTask {
  html: string;
  apply: (translatedHtml: string) => void;
}

function isTranslatableImageName(name: unknown): name is string {
  return (
    typeof name === "string" &&
    name.trim().length > 0 &&
    !IMAGE_FILENAME_RE.test(name.trim())
  );
}

function collectBlockTasks(
  blocks: BlockNoteBlock[],
  plainTasks: PlainTask[],
  richTasks: RichTask[]
): BlockNoteBlock[] {
  return blocks.map((block) => {
    const cloned: BlockNoteBlock = {
      ...block,
      props: block.props ? { ...block.props } : undefined,
    };

    if (cloned.type === "codeBlock") {
      if (Array.isArray(block.children)) {
        cloned.children = collectBlockTasks(block.children, plainTasks, richTasks);
      }
      return cloned;
    }

    // Bloques personalizados y multimedia: solo props textuales, nunca URLs.
    if (cloned.props) {
      const props = cloned.props;
      if (cloned.type === "verse") {
        if (typeof props.reference === "string" && props.reference.trim()) {
          plainTasks.push({
            text: props.reference,
            apply: (v) => {
              props.reference = v;
            },
          });
        }
        if (typeof props.text === "string" && props.text.trim()) {
          plainTasks.push({
            text: props.text,
            apply: (v) => {
              props.text = v;
            },
          });
        }
      } else if (cloned.type === "health") {
        if (typeof props.text === "string" && props.text.trim()) {
          plainTasks.push({
            text: props.text,
            apply: (v) => {
              props.text = v;
            },
          });
        }
      } else if (cloned.type === "video") {
        if (typeof props.caption === "string" && props.caption.trim()) {
          plainTasks.push({
            text: props.caption,
            apply: (v) => {
              props.caption = v;
            },
          });
        }
      } else if (cloned.type === "image" || cloned.type === "file") {
        if (typeof props.caption === "string" && props.caption.trim()) {
          plainTasks.push({
            text: props.caption,
            apply: (v) => {
              props.caption = v;
            },
          });
        }
        if (isTranslatableImageName(props.name)) {
          plainTasks.push({
            text: props.name,
            apply: (v) => {
              props.name = v;
            },
          });
        }
      }
    }

    // Contenido inline estándar de BlockNote.
    if (Array.isArray(block.content)) {
      const serialized = inlineContentToTagHtml(block.content);
      if (serialized.html.trim().length > 0) {
        richTasks.push({
          html: serialized.html,
          apply: (translatedHtml) => {
            cloned.content = tagHtmlToInlineContent(translatedHtml, serialized);
          },
        });
      }
    } else if (
      block.content &&
      typeof block.content === "object" &&
      (block.content as { type?: string }).type === "tableContent"
    ) {
      const table = block.content as {
        type: "tableContent";
        columnWidths?: unknown;
        headerRows?: unknown;
        rows?: Array<{ cells: unknown[] }>;
      };
      if (Array.isArray(table.rows)) {
        const clonedRows = table.rows.map((row) => ({
          ...row,
          cells: row.cells.map((cell) => {
            if (Array.isArray(cell)) {
              const serialized = inlineContentToTagHtml(cell);
              if (!serialized.html.trim()) return cell;
              let nextCell: unknown = cell;
              richTasks.push({
                html: serialized.html,
                apply: (translatedHtml) => {
                  nextCell = tagHtmlToInlineContent(translatedHtml, serialized);
                },
              });
              // Se reemplaza al asignar en la fila vía getter/referencia tras traducir:
              return { __pendingCell: () => nextCell };
            }
            if (
              cell &&
              typeof cell === "object" &&
              Array.isArray((cell as { content?: unknown }).content)
            ) {
              const cellObj = { ...(cell as Record<string, unknown>) };
              const serialized = inlineContentToTagHtml(
                cellObj.content as unknown[]
              );
              if (serialized.html.trim()) {
                richTasks.push({
                  html: serialized.html,
                  apply: (translatedHtml) => {
                    cellObj.content = tagHtmlToInlineContent(
                      translatedHtml,
                      serialized
                    );
                  },
                });
              }
              return cellObj;
            }
            return cell;
          }),
        }));

        cloned.content = {
          ...table,
          rows: clonedRows,
        };
      }
    }

    if (Array.isArray(block.children)) {
      cloned.children = collectBlockTasks(block.children, plainTasks, richTasks);
    }

    return cloned;
  });
}

function finalizeTableCells(blocks: BlockNoteBlock[]) {
  for (const block of blocks) {
    if (
      block.content &&
      typeof block.content === "object" &&
      (block.content as { type?: string }).type === "tableContent"
    ) {
      const table = block.content as { rows?: Array<{ cells: unknown[] }> };
      if (Array.isArray(table.rows)) {
        for (const row of table.rows) {
          row.cells = row.cells.map((cell) => {
            if (
              cell &&
              typeof cell === "object" &&
              "__pendingCell" in cell &&
              typeof (cell as { __pendingCell: () => unknown }).__pendingCell ===
                "function"
            ) {
              return (cell as { __pendingCell: () => unknown }).__pendingCell();
            }
            return cell;
          });
        }
      }
    }
    if (Array.isArray(block.children)) {
      finalizeTableCells(block.children);
    }
  }
}

/** Recorta respetando límite máximo de caracteres del esquema sin cortar palabras. */
export function truncateAtWord(value: string, maxLength: number): string {
  const normalized = value.trim();
  if (normalized.length <= maxLength) return normalized;
  const slice = normalized.slice(0, maxLength);
  const lastSpace = slice.lastIndexOf(" ");
  if (lastSpace > maxLength * 0.6) {
    return slice.slice(0, lastSpace).trimEnd();
  }
  return slice.trimEnd();
}

/**
 * Traduce el borrador completo de un artículo (metadatos + documento BlockNote)
 * manteniendo intactos bloques, estilos inline, imágenes, vídeos y bloques propios.
 */
export async function translateArticleDraft(
  source: ArticleDraftSource,
  options: {
    sourceLocale: Locale;
    targetLocale: Locale;
    translator?: BatchTranslator;
    deeplOptions?: Omit<TranslateBatchOptions, "sourceLocale" | "targetLocale">;
  }
): Promise<TranslatedArticleDraft> {
  const translateBatch: BatchTranslator =
    options.translator ??
    ((texts, extra) =>
      translateWithDeepL(texts, {
        sourceLocale: options.sourceLocale,
        targetLocale: options.targetLocale,
        tagHandling: extra.tagHandling,
        ignoreTags: extra.ignoreTags,
        ...options.deeplOptions,
      }));

  const plainTasks: PlainTask[] = [];
  const richTasks: RichTask[] = [];

  let translatedTitle = source.title.trim();
  let translatedExcerpt = (source.excerpt ?? "").trim();
  let translatedSeoTitle = (source.seoTitle ?? "").trim();
  let translatedSeoDescription = (source.seoDescription ?? "").trim();

  if (translatedTitle) {
    plainTasks.push({
      text: translatedTitle,
      apply: (v) => {
        translatedTitle = truncateAtWord(v, 160);
      },
    });
  }
  if (translatedExcerpt) {
    plainTasks.push({
      text: translatedExcerpt,
      apply: (v) => {
        translatedExcerpt = truncateAtWord(v, 300);
      },
    });
  }
  if (translatedSeoTitle) {
    plainTasks.push({
      text: translatedSeoTitle,
      apply: (v) => {
        translatedSeoTitle = truncateAtWord(v, 160);
      },
    });
  }
  if (translatedSeoDescription) {
    plainTasks.push({
      text: translatedSeoDescription,
      apply: (v) => {
        translatedSeoDescription = truncateAtWord(v, 300);
      },
    });
  }

  const inputBlocks: BlockNoteBlock[] = Array.isArray(source.contentJson)
    ? (source.contentJson as BlockNoteBlock[])
    : [{ type: "paragraph" }];

  const clonedBlocks = collectBlockTasks(inputBlocks, plainTasks, richTasks);

  const [plainResults, richResults] = await Promise.all([
    plainTasks.length > 0
      ? translateBatch(
          plainTasks.map((t) => t.text),
          {}
        )
      : Promise.resolve([]),
    richTasks.length > 0
      ? translateBatch(
          richTasks.map((t) => t.html),
          { tagHandling: "html", ignoreTags: ["code"] }
        )
      : Promise.resolve([]),
  ]);

  plainTasks.forEach((task, i) => {
    task.apply(plainResults[i] ?? task.text);
  });
  richTasks.forEach((task, i) => {
    task.apply(richResults[i] ?? task.html);
  });
  finalizeTableCells(clonedBlocks);

  return {
    title: translatedTitle,
    slug: slugify(translatedTitle) || "articulo",
    excerpt: translatedExcerpt,
    seoTitle: translatedSeoTitle,
    seoDescription: translatedSeoDescription,
    contentJson: clonedBlocks,
  };
}
