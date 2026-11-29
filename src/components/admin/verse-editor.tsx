"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { saveVerseAction } from "@/app/[locale]/admin/verse/actions";
import type { VerseData } from "@/lib/verses";

interface VerseEditorProps {
  verseEs: VerseData;
  verseEn: VerseData;
}

export function VerseEditor({ verseEs, verseEn }: VerseEditorProps) {
  const t = useTranslations("adminVerse");
  const [isPending, startTransition] = useTransition();
  const [saveState, setSaveState] = useState<"idle" | "saved" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  const [date, setDate] = useState(verseEs.date ?? today);
  const [refEs, setRefEs] = useState(verseEs.reference);
  const [textEs, setTextEs] = useState(verseEs.text);
  const [refEn, setRefEn] = useState(verseEn.reference);
  const [textEn, setTextEn] = useState(verseEn.text);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaveState("idle");
    startTransition(async () => {
      const result = await saveVerseAction({
        date,
        reference_es: refEs,
        text_es: textEs,
        reference_en: refEn || undefined,
        text_en: textEn || undefined,
      });
      if (result.ok) {
        setSaveState("saved");
      } else {
        setSaveState("error");
        setErrorMsg(result.error ?? t("saveError"));
      }
    });
  };

  const inputClass =
    "w-full rounded-lg border border-line bg-surface px-3 py-2 font-ui text-sm outline-none focus:border-olive";

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Fecha */}
      <label className="block space-y-1">
        <span className="font-ui text-xs uppercase tracking-widest text-muted">
          {t("date")}
        </span>
        <input
          type="date"
          className={inputClass}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
        />
      </label>

      {/* Español */}
      <fieldset className="space-y-3 rounded-xl border border-line p-4">
        <legend className="px-1 font-ui text-xs font-semibold uppercase tracking-widest text-terracotta">
          Español
        </legend>
        <label className="block space-y-1">
          <span className="font-ui text-xs uppercase tracking-widest text-muted">
            {t("reference")}
          </span>
          <input
            className={inputClass}
            value={refEs}
            onChange={(e) => setRefEs(e.target.value)}
            placeholder="Mateo 11:28"
            required
          />
        </label>
        <label className="block space-y-1">
          <span className="font-ui text-xs uppercase tracking-widest text-muted">
            {t("text")}
          </span>
          <textarea
            className={inputClass}
            rows={3}
            value={textEs}
            onChange={(e) => setTextEs(e.target.value)}
            placeholder="Venid a mí todos los que estáis cargados…"
            required
          />
        </label>
      </fieldset>

      {/* Inglés */}
      <fieldset className="space-y-3 rounded-xl border border-line p-4">
        <legend className="px-1 font-ui text-xs font-semibold uppercase tracking-widest text-terracotta">
          English <span className="font-normal normal-case text-muted">({t("optional")})</span>
        </legend>
        <label className="block space-y-1">
          <span className="font-ui text-xs uppercase tracking-widest text-muted">
            {t("reference")}
          </span>
          <input
            className={inputClass}
            value={refEn}
            onChange={(e) => setRefEn(e.target.value)}
            placeholder="Matthew 11:28"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-ui text-xs uppercase tracking-widest text-muted">
            {t("text")}
          </span>
          <textarea
            className={inputClass}
            rows={3}
            value={textEn}
            onChange={(e) => setTextEn(e.target.value)}
            placeholder="Come to me, all you who are weary…"
          />
        </label>
      </fieldset>

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-full bg-olive px-6 py-2 font-ui text-sm text-white hover:opacity-90 disabled:opacity-50"
        >
          {isPending ? t("saving") : t("save")}
        </button>
        {saveState === "saved" && (
          <span className="font-ui text-sm text-olive">{t("saved")}</span>
        )}
        {saveState === "error" && (
          <span className="font-ui text-sm text-terracotta">{errorMsg}</span>
        )}
      </div>
    </form>
  );
}
