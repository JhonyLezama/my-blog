"use client";

import { createElement, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { buildShareLinks, type ShareLinkId } from "../lib/share";

const NETWORK_LABELS: Record<ShareLinkId, string> = {
  whatsapp: "WhatsApp",
  facebook: "Facebook",
  x: "X",
  telegram: "Telegram",
  email: "Email",
};

export interface ShareButtonsProps {
  title: string;
  /** Ruta relativa del artículo, por ejemplo `/es/blog/mi-articulo`. */
  path: string;
  /** URL absoluta ya calculada; se usa en pruebas y renderizado estático. */
  url?: string;
}

export function ShareButtons({ title, path, url }: ShareButtonsProps) {
  const t = useTranslations("post");
  const [currentUrl, setCurrentUrl] = useState(url ?? "");
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  useEffect(() => {
    if (url) {
      setCurrentUrl(url);
      return;
    }
    setCurrentUrl(new URL(path, window.location.origin).toString());
  }, [path, url]);

  useEffect(() => {
    setCanNativeShare(typeof navigator.share === "function");
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const shareUrl = currentUrl || path;
  const links = buildShareLinks({ url: shareUrl, title });

  async function copyLink() {
    setCopyFailed(false);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = shareUrl;
        textArea.style.position = "fixed";
        textArea.style.opacity = "0";
        document.body.appendChild(textArea);
        textArea.select();
        const copiedOk = document.execCommand("copy");
        document.body.removeChild(textArea);
        if (!copiedOk) throw new Error("copy");
      }
      setCopied(true);
    } catch {
      setCopyFailed(true);
    }
  }

  async function nativeShare() {
    try {
      await navigator.share({ title, url: shareUrl });
    } catch {
      // El usuario canceló el menú nativo: no hay nada que hacer.
    }
  }

  return createElement(
    "section",
    { "aria-label": t("share"), className: "mt-8 border-y border-line py-4" },
    createElement(
      "div",
      { className: "flex flex-wrap items-center gap-2" },
      createElement(
        "span",
        {
          key: "label",
          className:
            "mr-1 font-ui text-xs font-medium uppercase tracking-widest text-muted",
        },
        t("share")
      ),
      ...links.map((link) =>
        createElement(
          "a",
          {
            key: link.id,
            href: link.href,
            target: "_blank",
            rel: "noopener noreferrer",
            title: NETWORK_LABELS[link.id],
            "aria-label": t("shareOn", { network: NETWORK_LABELS[link.id] }),
            className:
              "flex h-9 w-9 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-olive hover:text-olive",
          },
          createElement(ShareIcon, { id: link.id })
        )
      ),
      createElement(
        "button",
        {
          key: "copy",
          type: "button",
          onClick: copyLink,
          title: t("copyLink"),
          "aria-label": t("copyLink"),
          className:
            "flex h-9 w-9 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-olive hover:text-olive",
        },
        copied ? createElement(CheckIcon) : createElement(LinkIcon)
      ),
      canNativeShare
        ? createElement(
            "button",
            {
              key: "native",
              type: "button",
              onClick: nativeShare,
              className:
                "flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 font-ui text-xs text-muted transition-colors hover:border-olive hover:text-olive",
            },
            createElement(ShareIcon, { id: "native" }),
            t("shareNative")
          )
        : null
    ),
    createElement(
      "p",
      {
        key: "status",
        role: "status",
        "aria-live": "polite",
        className: "mt-2 min-h-4 font-ui text-xs text-olive",
      },
      copied ? t("copied") : copyFailed ? t("copyFailed") : ""
    )
  );
}

function ShareIcon({ id }: { id: ShareLinkId | "native" }) {
  const base = {
    className: "h-4 w-4",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  switch (id) {
    case "whatsapp":
      return createElement(
        "svg",
        base,
        createElement("path", {
          d: "M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z",
        })
      );
    case "facebook":
      return createElement(
        "svg",
        base,
        createElement("path", {
          d: "M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z",
        })
      );
    case "x":
      return createElement(
        "svg",
        { ...base, fill: "currentColor", stroke: "none" },
        createElement("path", {
          d: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z",
        })
      );
    case "telegram":
      return createElement(
        "svg",
        base,
        createElement("path", { d: "m22 2-7 20-4-9-9-4Z" }),
        createElement("path", { d: "M22 2 11 13" })
      );
    case "email":
      return createElement(
        "svg",
        base,
        createElement("rect", { x: 2, y: 4, width: 20, height: 16, rx: 2 }),
        createElement("path", { d: "m22 7-10 6L2 7" })
      );
    case "native":
      return createElement(
        "svg",
        base,
        createElement("circle", { cx: 18, cy: 5, r: 3 }),
        createElement("circle", { cx: 6, cy: 12, r: 3 }),
        createElement("circle", { cx: 18, cy: 19, r: 3 }),
        createElement("path", {
          d: "m8.59 13.51 6.83 3.98M15.41 6.51 8.59 10.49",
        })
      );
  }
}

function LinkIcon() {
  const base = {
    className: "h-4 w-4",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  return createElement(
    "svg",
    base,
    createElement("path", {
      d: "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71",
    }),
    createElement("path", {
      d: "M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
    })
  );
}

function CheckIcon() {
  const base = {
    className: "h-4 w-4",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  return createElement(
    "svg",
    base,
    createElement("path", { d: "M20 6 9 17l-5-5" })
  );
}
