"use client";

import { createElement, useEffect, useState, useTransition } from "react";
import { toggleReaction } from "../app/[locale]/blog/[slug]/actions";
import { applyLocalReaction } from "../lib/reactions";

interface ReactionButtonProps {
  commentId: string;
  count: number;
  active: boolean;
  reactLabel: string;
  failedLabel: string;
  signInLabel?: string;
}

export function ReactionButton({
  commentId,
  count,
  active,
  reactLabel,
  failedLabel,
  signInLabel,
}: ReactionButtonProps) {
  const [isPending, startTransition] = useTransition();
  const [local, setLocal] = useState<{ count: number; active: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = local ?? { count, active };

  // El servidor sigue siendo la fuente de verdad cuando envía valores nuevos.
  useEffect(() => {
    setLocal(null);
  }, [count, active]);

  const onClick = () => {
    const previous = shown;
    const next = applyLocalReaction(previous.count, previous.active);
    setError(null);
    setLocal(next);

    startTransition(async () => {
      const result = await toggleReaction({ commentId });
      if (!result.ok) {
        setLocal(previous);
        setError(
          result.error === "signInRequired" && signInLabel
            ? signInLabel
            : failedLabel
        );
      }
    });
  };

  return createElement(
    "span",
    { className: "inline-flex flex-wrap items-center gap-2" },
    createElement(
      "button",
      {
        type: "button",
        "aria-label": reactLabel,
        "aria-pressed": shown.active,
        disabled: isPending,
        onClick,
        className: `rounded-full border px-2 py-0.5 font-ui text-xs transition-colors ${
          shown.active
            ? "border-olive bg-olive/10 text-olive"
            : "border-line text-muted hover:border-olive hover:text-olive"
        } disabled:opacity-50`,
      },
      "👍",
      createElement("span", null, String(shown.count))
    ),
    error
      ? createElement(
          "span",
          { role: "alert", className: "font-ui text-xs text-terracotta" },
          error
        )
      : null
  );
}
