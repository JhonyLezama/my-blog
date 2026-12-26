import { createElement, type ComponentType, type ReactNode } from "react";
import type { Locale } from "../lib/i18n";
import { formatPostDate, postCardImageUrl } from "../lib/post-cards";
import { CategoryIcon } from "./category-icon";

export interface PostCardData {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  readingMinutes: number;
  publishedAt: string | null;
  coverPath: string | null;
  contentHtml: string | null;
  categoryName: string | null;
  categoryIcon?: string | null;
}

interface PostCardProps {
  post: PostCardData;
  locale: Locale;
  baseUrl?: string;
  readingTimeLabel: string;
  LinkComponent: ComponentType<{
    href: string;
    className?: string;
    "aria-label"?: string;
    children?: ReactNode;
  }>;
}

type IconName = "tag" | "calendar" | "clock" | "arrow" | "book";

const ICON_PATHS: Record<IconName, string[]> = {
  tag: [
    "M20.6 13.4 12 22l-9-9V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z",
    "M8 8h.01",
  ],
  calendar: ["M8 2v4M16 2v4M3 10h18", "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"],
  clock: ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z", "M12 7v5l3.5 2"],
  arrow: ["M5 12h14", "m13 6 6 6-6 6"],
  book: [
    "M4 19.5A2.5 2.5 0 0 1 6.5 17H20",
    "M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z",
  ],
};

function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return createElement(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.75,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true",
    },
    ...ICON_PATHS[name].map((d, index) =>
      createElement("path", { key: index, d })
    )
  );
}

/** Card presentacional de "Últimas entradas": portada, fecha e iconos. */
export function PostCard({
  post,
  locale,
  baseUrl,
  readingTimeLabel,
  LinkComponent,
}: PostCardProps) {
  const href = `/blog/${post.slug}`;
  const imageUrl = postCardImageUrl(baseUrl, post.coverPath, post.contentHtml);
  const date = formatPostDate(locale, post.publishedAt);

  return createElement(
    "li",
    {
      key: post.id,
      className:
        "group overflow-hidden rounded-xl border border-line bg-surface transition-shadow hover:shadow-md",
    },
    createElement(
      LinkComponent,
      {
        href,
        className: "block aspect-video overflow-hidden bg-olive/5",
        "aria-label": post.title,
      },
      imageUrl
        ? createElement("img", {
            src: imageUrl,
            alt: post.title,
            loading: "lazy",
            className:
              "h-full w-full object-cover transition-transform duration-300 group-hover:scale-105",
          })
        : createElement(
            "div",
            {
              className:
                "flex h-full w-full items-center justify-center bg-gradient-to-br from-olive/10 via-terracotta/10 to-transparent text-olive",
            },
            createElement(Icon, { name: "book", size: 32 })
          )
    ),
    createElement(
      "div",
      { className: "space-y-2 p-3.5 sm:space-y-3 sm:p-5" },
      post.categoryName &&
        createElement(
          "p",
          {
            className:
              "flex items-center gap-1.5 font-ui text-[10px] uppercase tracking-widest text-terracotta sm:gap-2 sm:text-xs",
          },
          post.categoryIcon
            ? createElement(CategoryIcon, { icon: post.categoryIcon, className: "h-3.5 w-3.5" })
            : createElement(Icon, { name: "tag" }),
          post.categoryName
        ),
      createElement(
        "h3",
        { className: "font-display text-base leading-snug line-clamp-2 sm:text-xl" },
        createElement(
          LinkComponent,
          { href, className: "hover:text-olive" },
          post.title
        )
      ),
      post.excerpt &&
        createElement(
          "p",
          { className: "text-xs text-muted line-clamp-2 sm:text-sm sm:line-clamp-3" },
          post.excerpt
        ),
      createElement(
        "div",
        {
          className:
            "flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 font-ui text-[11px] text-muted sm:gap-x-4 sm:gap-y-2 sm:pt-2 sm:text-xs",
        },
        date &&
          createElement(
            "span",
            { className: "inline-flex items-center gap-1.5" },
            createElement(Icon, { name: "calendar" }),
            date
          ),
        createElement(
          "span",
          { className: "inline-flex items-center gap-1.5" },
          createElement(Icon, { name: "clock" }),
          readingTimeLabel
        ),
        createElement(
          LinkComponent,
          {
            href,
            className:
              "ml-auto inline-flex items-center gap-1 text-olive hover:opacity-80",
            "aria-label": post.title,
          },
          createElement(Icon, { name: "arrow" })
        )
      )
    )
  );
}
