"use client";

import { createElement, useState, useTransition, type FormEvent } from "react";
import { subscribeToNewsletter } from "../app/[locale]/newsletter/actions";
import type { Locale } from "../lib/i18n";

interface NewsletterFormProps {
  locale: Locale;
  source: "home" | "footer";
  labels: {
    emailLabel: string;
    placeholder: string;
    submit: string;
    submitting: string;
    success: string;
    error: string;
    honeypot: string;
  };
}

export function NewsletterForm({ locale, source, labels }: NewsletterFormProps) {
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);

    startTransition(async () => {
      const result = await subscribeToNewsletter({
        email: String(data.get("email") ?? ""),
        website: String(data.get("website") ?? ""),
        locale,
        source,
      });
      setIsError(!result.ok);
      setMessage(result.ok ? labels.success : labels.error);
      if (result.ok) form.reset();
    });
  };

  return createElement(
    "form",
    { onSubmit, className: "flex flex-wrap items-end gap-3" },
    createElement(
      "label",
      { className: "flex min-w-0 flex-1 flex-col gap-1 font-ui text-xs text-muted" },
      labels.emailLabel,
      createElement("input", {
        type: "email",
        name: "email",
        required: true,
        placeholder: labels.placeholder,
        autoComplete: "email",
        className: "w-full rounded-full border border-line bg-paper px-4 py-2 font-ui text-sm text-ink",
      })
    ),
    createElement(
      "label",
      { "aria-hidden": true, className: "sr-only" },
      labels.honeypot,
      createElement("input", {
        type: "text",
        name: "website",
        tabIndex: -1,
        autoComplete: "off",
        className: "sr-only",
      })
    ),
    createElement(
      "button",
      {
        type: "submit",
        disabled: isPending,
        className: "rounded-full bg-olive px-5 py-2 font-ui text-sm text-white hover:opacity-90 disabled:opacity-50",
      },
      isPending ? labels.submitting : labels.submit
    ),
    message
      ? createElement(
          "p",
          {
            role: isError ? "alert" : "status",
            className: `w-full font-ui text-sm ${isError ? "text-terracotta" : "text-olive"}`,
          },
          message
        )
      : null
  );
}
