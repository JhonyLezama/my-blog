"use client";

import dynamic from "next/dynamic";
import type { EditorInitialData } from "@/lib/editor-draft";

/** BlockNote y Mantine requieren DOM: se cargan solo en el navegador. */
const ArticleEditor = dynamic(
  () => import("./ArticleEditor").then((module) => module.ArticleEditor),
  {
    ssr: false,
    loading: () => (
      <p className="font-ui text-sm text-muted">Cargando editor…</p>
    ),
  }
);

export function ArticleEditorClient({
  initial,
}: {
  initial: EditorInitialData;
}) {
  return <ArticleEditor initial={initial} />;
}
