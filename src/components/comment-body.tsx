"use client";

import { useState } from "react";

interface CommentBodyProps {
  body: string;
  maxLength?: number;
  maxLines?: number;
  expandLabel?: string;
  collapseLabel?: string;
}

export function CommentBody({
  body,
  maxLength = 280,
  maxLines = 4,
  expandLabel = "Ver más",
  collapseLabel = "Ver menos",
}: CommentBodyProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const lines = body.split("\n");
  const isTooLong = body.length > maxLength;
  const hasTooManyLines = lines.length > maxLines;
  const shouldTruncate = isTooLong || hasTooManyLines;

  if (!shouldTruncate) {
    return <p className="font-reading text-sm whitespace-pre-wrap">{body}</p>;
  }

  let truncatedText = body;
  if (!isExpanded) {
    if (isTooLong) {
      const slice = body.slice(0, maxLength);
      const lastSpace = slice.lastIndexOf(" ");
      truncatedText = `${(lastSpace > maxLength * 0.7 ? slice.slice(0, lastSpace) : slice).trimEnd()}…`;
    } else if (hasTooManyLines) {
      truncatedText = `${lines.slice(0, maxLines).join("\n").trimEnd()}…`;
    }
  }

  return (
    <div className="space-y-1">
      <p className="font-reading text-sm whitespace-pre-wrap">{truncatedText}</p>
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        className="font-ui text-xs font-medium text-olive hover:underline focus:outline-none"
      >
        {isExpanded ? collapseLabel : expandLabel}
      </button>
    </div>
  );
}
