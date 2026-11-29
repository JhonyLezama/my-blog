"use client";

import { useMemo, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { CommentAvatar } from "./comment-avatar";
import { CommentBody } from "./comment-body";
import { ReactionButton } from "./reaction-button";
import type { Locale } from "../lib/i18n";
import {
  buildCommentTree,
  commentStatusLabelKey,
  visibleCommentCount,
  visibleControls,
  type CommentNode,
  type CommentRow,
} from "../lib/comments-tree";
import {
  addComment,
  editComment,
  reportComment,
  type ActionResult,
} from "../app/[locale]/blog/[slug]/actions";

interface CommentsSectionProps {
  postId: string;
  rows: CommentRow[];
  viewer: { id: string; name: string } | null;
  locale: Locale;
  reactionCounts?: Record<string, number>;
  viewerReactions?: string[];
  unavailable?: boolean;
}

type Reason = "spam" | "abuse" | "offtopic" | "other";

export function CommentsSection({
  postId,
  rows,
  viewer,
  locale,
  reactionCounts = {},
  viewerReactions = [],
  unavailable = false,
}: CommentsSectionProps) {
  const t = useTranslations("comments");
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const tree = useMemo(() => buildCommentTree(rows), [rows]);
  const visibleCount = useMemo(() => visibleCommentCount(rows), [rows]);

  const INITIAL_VISIBLE_COUNT = 5;
  const [visibleLimit, setVisibleLimit] = useState(INITIAL_VISIBLE_COUNT);
  const visibleTree = useMemo(() => tree.slice(0, visibleLimit), [tree, visibleLimit]);
  const remainingCount = tree.length - visibleLimit;

  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState("");
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reason, setReason] = useState<Reason>("spam");
  const [details, setDetails] = useState("");
  const [error, setError] = useState<string | null>(null);

  const run = (action: () => Promise<ActionResult>, onSuccess?: () => void) => {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        setError(t.has(result.error) ? t(result.error) : t("error"));
        return;
      }
      onSuccess?.();
      router.refresh();
    });
  };

  const renderNode = (node: CommentNode) => {
    const controls = visibleControls(viewer?.id ?? null, node, new Date());
    const labelKey = commentStatusLabelKey(node.status);

    return (
      <li key={node.id} className="border-l border-line pl-4">
        <div className="space-y-2 py-3">
          <div className="flex items-center gap-2">
            <CommentAvatar
              authorId={node.author_id}
              authorName={node.author_name}
              avatarUrl={node.author_avatar_url}
            />
            <p className="font-ui text-xs text-muted">
              {node.author_name}
              {node.edited_at ? ` · ${t("edited")}` : ""}
            </p>
          </div>
          {labelKey === "visible" ? (
            <CommentBody
              body={node.body}
              expandLabel={t("readMore")}
              collapseLabel={t("readLess")}
            />
          ) : (
            <p className="font-ui text-sm italic text-muted">{t(labelKey)}</p>
          )}

          <div className="flex flex-wrap gap-3 font-ui text-xs">
            {controls.reply && (
              <button
                type="button"
                className="text-olive hover:underline"
                disabled={isPending}
                onClick={() => setReplyTo(replyTo === node.id ? null : node.id)}
              >
                {t("reply")}
              </button>
            )}
            {controls.edit && (
              <button
                type="button"
                className="text-olive hover:underline"
                disabled={isPending}
                onClick={() => {
                  setEditingId(editingId === node.id ? null : node.id);
                  setEditBody(node.body);
                }}
              >
                {t("edit")}
              </button>
            )}
            {controls.report && (
              <button
                type="button"
                className="text-terracotta hover:underline"
                disabled={isPending}
                onClick={() => {
                  setReportingId(reportingId === node.id ? null : node.id);
                  setReason("spam");
                  setDetails("");
                }}
              >
                {t("report")}
              </button>
            )}
            {labelKey === "visible" && (
              <ReactionButton
                commentId={node.id}
                count={reactionCounts[node.id] ?? 0}
                active={viewerReactions.includes(node.id)}
                reactLabel={t("react")}
                failedLabel={t("reactionFailed")}
                signInLabel={t("signInRequired")}
              />
            )}
          </div>

          {replyTo === node.id && (
            <form
              className="space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                run(
                  () => addComment({ postId, parentId: node.id, body }),
                  () => {
                    setBody("");
                    setReplyTo(null);
                  }
                );
              }}
            >
              <textarea
                value={body}
                onChange={(event) => setBody(event.target.value)}
                maxLength={2000}
                rows={3}
                className="w-full rounded-md border border-line bg-surface p-2 font-reading text-sm"
                aria-label={t("reply")}
              />
              <button
                type="submit"
                disabled={isPending || !body.trim()}
                className="rounded-full bg-olive px-4 py-2 font-ui text-sm text-white disabled:opacity-60"
              >
                {t("send")}
              </button>
            </form>
          )}

          {editingId === node.id && (
            <form
              className="space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                run(
                  () => editComment({ commentId: node.id, body: editBody }),
                  () => setEditingId(null)
                );
              }}
            >
              <textarea
                value={editBody}
                onChange={(event) => setEditBody(event.target.value)}
                maxLength={2000}
                rows={3}
                className="w-full rounded-md border border-line bg-surface p-2 font-reading text-sm"
                aria-label={t("edit")}
              />
              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={isPending || !editBody.trim()}
                  className="rounded-full bg-olive px-4 py-2 font-ui text-sm text-white disabled:opacity-60"
                >
                  {t("send")}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="font-ui text-sm text-muted hover:underline"
                >
                  {t("cancel")}
                </button>
              </div>
            </form>
          )}

          {reportingId === node.id && (
            <form
              className="space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                run(
                  () => reportComment({ commentId: node.id, reason, details: details || undefined }),
                  () => setReportingId(null)
                );
              }}
            >
              <p className="font-ui text-xs font-medium">{t("reportTitle")}</p>
              <select
                value={reason}
                onChange={(event) => setReason(event.target.value as Reason)}
                className="rounded-md border border-line bg-surface p-2 font-ui text-sm"
                aria-label={t("reportTitle")}
              >
                {(["spam", "abuse", "offtopic", "other"] as const).map((key) => (
                  <option key={key} value={key}>
                    {t(`reason_${key}`)}
                  </option>
                ))}
              </select>
              <input
                value={details}
                onChange={(event) => setDetails(event.target.value)}
                maxLength={500}
                className="w-full rounded-md border border-line bg-surface p-2 font-ui text-sm"
                placeholder={t("details")}
              />
              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-full bg-terracotta px-4 py-2 font-ui text-sm text-white disabled:opacity-60"
                >
                  {t("send")}
                </button>
                <button
                  type="button"
                  onClick={() => setReportingId(null)}
                  className="font-ui text-sm text-muted hover:underline"
                >
                  {t("cancel")}
                </button>
              </div>
            </form>
          )}
        </div>
        {node.children.length > 0 && (
          <ul className="ml-2 space-y-1">{node.children.map(renderNode)}</ul>
        )}
      </li>
    );
  };

  return (
    <section id="comments" className="mx-auto mt-12 max-w-3xl border-t border-line pt-8">
      <h2 className="font-display text-2xl">
        {t("title")}{" "}
        <span className="font-ui text-sm font-normal text-muted">
          ({t("count", { count: visibleCount })})
        </span>
      </h2>
      {unavailable ? (
        <p className="mt-4 font-ui text-sm text-muted">{t("unavailable")}</p>
      ) : (
        <>
          {viewer ? (
            <form
              className="mt-4 space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                run(
                  () => addComment({ postId, body }),
                  () => setBody("")
                );
              }}
            >
              <textarea
                value={body}
                onChange={(event) => setBody(event.target.value)}
                maxLength={2000}
                rows={4}
                placeholder={t("placeholder")}
                className="w-full rounded-md border border-line bg-surface p-3 font-reading text-sm"
              />
              <div className="flex items-center justify-between">
                <span className="font-ui text-xs text-muted">
                  {t("characters", { count: body.length })}
                </span>
                <button
                  type="submit"
                  disabled={isPending || !body.trim()}
                  className="rounded-full bg-olive px-5 py-2 font-ui text-sm text-white disabled:opacity-60"
                >
                  {t("submit")}
                </button>
              </div>
            </form>
          ) : (
            <p className="mt-4 font-ui text-sm text-muted">
              <Link
                href={`/${locale}/auth/signin?next=${encodeURIComponent(pathname)}`}
                className="text-olive hover:underline"
              >
                {t("signIn")}
              </Link>
            </p>
          )}

          {error && (
            <p className="mt-3 font-ui text-sm text-terracotta" role="alert">
              {error}
            </p>
          )}

          {tree.length === 0 ? (
            <p className="mt-6 font-ui text-sm text-muted">{t("empty")}</p>
          ) : (
            <>
              <ul className="mt-6 space-y-2">{visibleTree.map(renderNode)}</ul>
              {remainingCount > 0 && (
                <div className="mt-6 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((prev) => prev + 5)}
                    className="rounded-full border border-line bg-surface px-5 py-2 font-ui text-xs font-medium text-ink transition-colors hover:border-olive hover:text-olive shadow-xs"
                  >
                    {t("showMoreComments", { count: remainingCount })}
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
