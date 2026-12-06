"use client";

import { useEffect, useState, useTransition } from "react";
import { togglePostReaction } from "../app/[locale]/blog/[slug]/actions";
import { applyLocalReaction } from "../lib/reactions";
import type { PostReactionCounts, PostReactionKind } from "../lib/post-reactions";

interface PostReactionsProps {
  postId: string;
  counts: PostReactionCounts;
  viewer: PostReactionKind[];
  title: string;
  amenLabel: string;
  helpedLabel: string;
  failedLabel: string;
  signInLabel: string;
}

const emojis: Record<PostReactionKind, string> = {
  amen: "🙏",
  helped: "❤️",
};

type LocalState = Record<PostReactionKind, { count: number; active: boolean }>;

export function PostReactions({
  postId,
  counts,
  viewer,
  title,
  amenLabel,
  helpedLabel,
  failedLabel,
  signInLabel,
}: PostReactionsProps) {
  const [isPending, startTransition] = useTransition();
  const [local, setLocal] = useState<LocalState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const serverState: LocalState = {
    amen: { count: counts.amen, active: viewer.includes("amen") },
    helped: { count: counts.helped, active: viewer.includes("helped") },
  };
  const shown = local ?? serverState;

  // El servidor sigue siendo la fuente de verdad cuando envía valores nuevos.
  const viewerKey = viewer.join(",");
  useEffect(() => {
    setLocal(null);
  }, [counts.amen, counts.helped, viewerKey]);

  const onClick = (kind: PostReactionKind) => {
    const previous = shown;
    const next = {
      ...previous,
      [kind]: applyLocalReaction(previous[kind].count, previous[kind].active),
    };
    setError(null);
    setLocal(next);

    startTransition(async () => {
      const result = await togglePostReaction({ postId, kind });
      if (!result.ok) {
        setLocal(previous);
        setError(
          result.error === "signInRequired" ? signInLabel : failedLabel
        );
      }
    });
  };

  const labels: Record<PostReactionKind, string> = {
    amen: amenLabel,
    helped: helpedLabel,
  };

  return (
    <section className="mt-8 rounded-lg border border-line bg-surface/60 p-4">
      <p className="font-ui text-sm font-medium text-ink">{title}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {(["amen", "helped"] as const).map((kind) => {
          const state = shown[kind];
          return (
            <button
              key={kind}
              type="button"
              aria-label={labels[kind]}
              aria-pressed={state.active}
              disabled={isPending}
              onClick={() => onClick(kind)}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-ui text-sm transition-colors ${
                state.active
                  ? "border-olive bg-olive/10 text-olive"
                  : "border-line text-muted hover:border-olive hover:text-olive"
              } disabled:opacity-50`}
            >
              <span aria-hidden>{emojis[kind]}</span>
              <span>{labels[kind]}</span>
              {state.count > 0 && <span>{state.count}</span>}
            </button>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="mt-2 font-ui text-xs text-terracotta">
          {error}
        </p>
      )}
    </section>
  );
}
