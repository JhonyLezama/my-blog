"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { Breadcrumbs } from "../breadcrumbs";
import type { Locale } from "../../lib/i18n";
import type { CommentRow, CommentStatus } from "../../lib/comments-tree";
import { commentStatusLabelKey } from "../../lib/comments-tree";
import type { ReportGroup } from "../../lib/comment-reports";
import {
  resolveReports,
  setCommentStatus,
} from "../../app/[locale]/admin/comments/actions";
import type { ActionResult } from "../../app/[locale]/blog/[slug]/actions";

interface CommentsAdminProps {
  locale: Locale;
  status: CommentStatus;
  reports: ReportGroup[];
  reported: CommentRow[];
  comments: CommentRow[];
  titles: Record<string, string>;
}

const STATUSES: CommentStatus[] = ["visible", "hidden", "deleted"];

export function CommentsAdmin({
  locale,
  status,
  reports,
  reported,
  comments,
  titles,
}: CommentsAdminProps) {
  const tc = useTranslations("adminComments");
  const tv = useTranslations("comments");
  const tNav = useTranslations("nav");
  const tBreadcrumbs = useTranslations("breadcrumbs");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const byId = new Map(reported.map((comment) => [comment.id, comment]));

  const run = (action: () => Promise<ActionResult>) => {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(tc.has(result.error) ? tc(result.error) : tc("error"));
      else router.refresh();
    });
  };

  const row = (comment: CommentRow, extra?: React.ReactNode) => {
    const labelKey = commentStatusLabelKey(comment.status);
    return (
      <li key={comment.id} className="space-y-2 rounded-lg border border-line p-4">
        <p className="font-ui text-xs text-muted">
          {titles[comment.post_id] ?? comment.post_id} · {comment.author_name}
          {labelKey !== "visible" ? ` · ${tv(labelKey)}` : ""}
        </p>
        <p className="font-reading text-sm whitespace-pre-wrap">{comment.body}</p>
        {extra}
        <div className="flex flex-wrap gap-3 font-ui text-xs">
          {comment.status !== "hidden" && (
            <button
              type="button"
              className="text-olive hover:underline"
              disabled={isPending}
              onClick={() =>
                run(() =>
                  setCommentStatus({
                    locale,
                    commentId: comment.id,
                    status: "hidden",
                  })
                )
              }
            >
              {tc("hide")}
            </button>
          )}
          {comment.status === "hidden" && (
            <button
              type="button"
              className="text-olive hover:underline"
              disabled={isPending}
              onClick={() =>
                run(() =>
                  setCommentStatus({
                    locale,
                    commentId: comment.id,
                    status: "visible",
                  })
                )
              }
            >
              {tc("restore")}
            </button>
          )}
          {comment.status !== "deleted" && (
            <button
              type="button"
              className="text-terracotta hover:underline"
              disabled={isPending}
              onClick={() => {
                if (window.confirm(tc("confirmDelete"))) {
                  run(() =>
                    setCommentStatus({
                      locale,
                      commentId: comment.id,
                      status: "deleted",
                    })
                  );
                }
              }}
            >
              {tc("delete")}
            </button>
          )}
        </div>
      </li>
    );
  };

  return (
    <section className="mx-auto max-w-4xl space-y-8">
      <div className="space-y-2">
        <Breadcrumbs
          ariaLabel={tBreadcrumbs("label")}
          items={[
            { label: tNav("home"), href: "/" },
            { label: tNav("admin"), href: "/admin" },
            { label: tc("title") },
          ]}
        />
        <h1 className="font-display text-3xl">{tc("title")}</h1>
      </div>

      {error && (
        <p className="font-ui text-sm text-terracotta" role="alert">
          {error}
        </p>
      )}

      <div className="space-y-3">
        <h2 className="font-display text-xl">{tc("reports")}</h2>
        {reports.length === 0 ? (
          <p className="font-ui text-sm text-muted">{tc("none")}</p>
        ) : (
          <ul className="space-y-3">
            {reports.map((group) => {
              const comment = byId.get(group.commentId);
              return row(
                comment ?? {
                  id: group.commentId,
                  post_id: "",
                  author_id: "",
                  parent_id: null,
                  depth: 1,
                  author_name: "",
                  body: "",
                  status: "visible",
                  edited_at: null,
                  created_at: new Date().toISOString(),
                },
                <div className="space-y-1">
                  <p className="font-ui text-xs text-muted">
                    {tc("reasons")}: {group.count} · {group.reasons.map((reason) => tv(`reason_${reason}`)).join(", ")}
                  </p>
                  <button
                    type="button"
                    className="font-ui text-xs text-olive hover:underline"
                    disabled={isPending}
                    onClick={() => run(() => resolveReports({ locale, commentId: group.commentId }))}
                  >
                    {tc("resolve")}
                  </button>
                </div>
              );
            })}
          </ul>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-4">
          <h2 className="font-display text-xl">{tc("recent")}</h2>
          <div className="flex gap-2 font-ui text-xs">
            {STATUSES.map((value) => (
              <Link
                key={value}
                href={`/${locale}/admin/comments?status=${value}`}
                className={value === status ? "text-olive underline" : "text-muted hover:underline"}
              >
                {value}
              </Link>
            ))}
          </div>
        </div>
        {comments.length === 0 ? (
          <p className="font-ui text-sm text-muted">{tc("empty")}</p>
        ) : (
          <ul className="space-y-3">{comments.map((comment) => row(comment))}</ul>
        )}
      </div>
    </section>
  );
}
