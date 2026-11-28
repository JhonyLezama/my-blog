"use client";

import { createElement, useState } from "react";
import { avatarFor } from "../lib/comments-avatar";

interface CommentAvatarProps {
  authorId: string;
  authorName: string;
  avatarUrl?: string | null;
}

export function CommentAvatar({ authorId, authorName, avatarUrl }: CommentAvatarProps) {
  const [broken, setBroken] = useState(false);
  const { url, initials, color } = avatarFor({
    authorId,
    authorName,
    authorAvatarUrl: avatarUrl,
  });

  if (url && !broken) {
    return createElement("img", {
      src: url,
      alt: "",
      width: 32,
      height: 32,
      loading: "lazy",
      referrerPolicy: "no-referrer",
      onError: () => setBroken(true),
      className: "h-8 w-8 shrink-0 rounded-full object-cover",
    });
  }

  return createElement(
    "span",
    {
      "aria-hidden": true,
      className:
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-ui text-sm text-white",
      style: { backgroundColor: color },
    },
    initials
  );
}
