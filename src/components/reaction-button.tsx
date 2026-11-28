"use client";

import { createElement, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toggleReaction } from "../app/[locale]/blog/[slug]/actions";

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
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const onClick = () => {
    setError(null);
    startTransition(async () => {
      const result = await toggleReaction({ commentId });
      if (!result.ok) {
        setError(
          result.error === "signInRequired" && signInLabel
            ? signInLabel
            : failedLabel
        );
        return;
      }
      router.refresh();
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
        "aria-pressed": active,
        disabled: isPending,
        onClick,
        className: `rounded-full border px-2 py-0.5 font-ui text-xs transition-colors ${
          active
            ? "border-olive bg-olive/10 text-olive"
            : "border-line text-muted hover:border-olive hover:text-olive"
        } disabled:opacity-50`,
      },
      "👍",
      createElement("span", null, String(count))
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
