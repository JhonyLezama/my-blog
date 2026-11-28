"use client";

import { BlockNoteSchema } from "@blocknote/core";
import { createReactBlockSpec } from "@blocknote/react";
import { videoEmbedUrl } from "@/lib/editor/sanitize";

const verse = createReactBlockSpec(
  {
    type: "verse" as const,
    propSchema: { reference: { default: "" }, text: { default: "" } },
    content: "none" as const,
  },
  {
    render: ({ block, editor }) => (
      <aside className="prose-verse rounded-lg border-l-4 border-gold bg-surface p-4">
        <input
          aria-label="Referencia"
          className="mb-2 w-full bg-transparent font-ui text-xs uppercase tracking-widest text-terracotta outline-none"
          placeholder="Juan 3:16"
          value={block.props.reference}
          onChange={(event) =>
            editor.updateBlock(block, {
              props: { ...block.props, reference: event.target.value },
            })
          }
        />
        <textarea
          aria-label="Texto del versículo"
          className="w-full resize-y bg-transparent font-reading text-lg outline-none"
          rows={4}
          placeholder="Escribe el versículo…"
          value={block.props.text}
          onChange={(event) =>
            editor.updateBlock(block, {
              props: { ...block.props, text: event.target.value },
            })
          }
        />
      </aside>
    ),
    toExternalHTML: ({ block }) => (
      <aside className="prose-verse">
        <p>{block.props.text}</p>
        <cite>{block.props.reference}</cite>
      </aside>
    ),
  }
);

const health = createReactBlockSpec(
  {
    type: "health" as const,
    propSchema: { text: { default: "" } },
    content: "none" as const,
  },
  {
    render: ({ block, editor }) => (
      <aside className="prose-health rounded-lg border border-terracotta/40 bg-terracotta/5 p-4">
        <p className="mb-2 font-ui text-xs uppercase tracking-widest text-terracotta">
          Aviso de salud
        </p>
        <textarea
          aria-label="Aviso de salud"
          className="w-full resize-y bg-transparent font-reading outline-none"
          rows={4}
          placeholder="Consulta a tu médico antes de…"
          value={block.props.text}
          onChange={(event) =>
            editor.updateBlock(block, {
              props: { ...block.props, text: event.target.value },
            })
          }
        />
      </aside>
    ),
    toExternalHTML: ({ block }) => (
      <aside className="prose-health">
        <p>{block.props.text}</p>
      </aside>
    ),
  }
);

const video = createReactBlockSpec(
  {
    type: "video" as const,
    propSchema: { url: { default: "" }, caption: { default: "" } },
    content: "none" as const,
  },
  {
    render: ({ block, editor }) => (
      <figure className="prose-video rounded-lg border border-line bg-surface p-4">
        <input
          aria-label="URL del vídeo"
          className="w-full bg-transparent font-ui text-sm outline-none"
          placeholder="https://youtu.be/… o https://vimeo.com/…"
          value={block.props.url}
          onChange={(event) =>
            editor.updateBlock(block, {
              props: { ...block.props, url: event.target.value },
            })
          }
        />
        <input
          aria-label="Pie de texto"
          className="mt-2 w-full bg-transparent font-ui text-xs text-muted outline-none"
          placeholder="Pie de texto (opcional)"
          value={block.props.caption}
          onChange={(event) =>
            editor.updateBlock(block, {
              props: { ...block.props, caption: event.target.value },
            })
          }
        />
        {videoEmbedUrl(block.props.url) ? (
          <p className="mt-2 font-ui text-xs text-olive">Vídeo aceptado</p>
        ) : (
          <p className="mt-2 font-ui text-xs text-terracotta">URL no válida</p>
        )}
      </figure>
    ),
    toExternalHTML: ({ block }) => {
      const embed = videoEmbedUrl(block.props.url);
      if (!embed) return <p>Vídeo no disponible</p>;
      return (
        <figure className="prose-video">
          <iframe src={embed} title="Vídeo" loading="lazy" allowFullScreen />
          {block.props.caption && <figcaption>{block.props.caption}</figcaption>}
        </figure>
      );
    },
  }
);

export const editorSchema = BlockNoteSchema.create().extend({
  blockSpecs: {
    verse: verse(),
    health: health(),
    video: video(),
  },
});
