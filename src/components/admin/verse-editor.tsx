"use client";

import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import {
  generateAutoVerseNowAction,
  getChapterVerseCountAction,
  lookupBiblePassageAction,
  saveVerseAction,
  saveVerseSettingsAction,
} from "@/app/[locale]/admin/verse/actions";
import { ENGLISH_BIBLES, SPANISH_BIBLES } from "@/lib/bible-api";
import { BIBLE_BOOKS, findBibleBook } from "@/lib/bible-books";
import type { Locale } from "@/lib/i18n";
import type { VerseAutomationSettings } from "@/lib/verse-sync";
import type { VerseData } from "@/lib/verses";

interface VerseEditorProps {
  locale: Locale;
  today: string;
  hasExactToday: boolean;
  verseEs: VerseData;
  verseEn: VerseData;
  initialSettings: VerseAutomationSettings;
}

const TIMEZONE_OPTIONS = [
  { value: "America/Lima", label: "UTC-5 (Lima / Bogotá / Quito)" },
  { value: "America/Mexico_City", label: "America/Mexico_City" },
  { value: "America/New_York", label: "America/New_York (ET)" },
  { value: "America/Santiago", label: "America/Santiago" },
  { value: "America/Argentina/Buenos_Aires", label: "America/Buenos_Aires (UTC-3)" },
  { value: "Europe/Madrid", label: "Europe/Madrid" },
  { value: "UTC", label: "UTC" },
];

export function VerseEditor({
  locale,
  today,
  hasExactToday,
  verseEs,
  verseEn,
  initialSettings,
}: VerseEditorProps) {
  const t = useTranslations("adminVerse");

  const [isSavingVerse, startSaveTransition] = useTransition();
  const [isLookingUp, startLookupTransition] = useTransition();
  const [isSavingSettings, startSettingsTransition] = useTransition();
  const [isGeneratingAuto, startAutoTransition] = useTransition();

  // Estado del versículo (manual o consultado)
  const [date, setDate] = useState(today);
  const [refEs, setRefEs] = useState(verseEs.reference);
  const [textEs, setTextEs] = useState(verseEs.text);
  const [refEn, setRefEn] = useState(verseEn.reference);
  const [textEn, setTextEn] = useState(verseEn.text);
  const [usedBibleEs, setUsedBibleEs] = useState(initialSettings.bibleIdEs);
  const [usedBibleEn, setUsedBibleEn] = useState(initialSettings.bibleIdEn);
  const [savedToday, setSavedToday] = useState(hasExactToday);

  const [saveState, setSaveState] = useState<"idle" | "saved" | "error">("idle");
  const [saveErrorMsg, setSaveErrorMsg] = useState<string | null>(null);

  // Estado del buscador por Libro / Capítulo / Versículo
  const [bookId, setBookId] = useState("JHN");
  const [chapter, setChapter] = useState(3);
  const [verseStart, setVerseStart] = useState(16);
  const [verseEnd, setVerseEnd] = useState<number | "">("");
  const [verseCount, setVerseCount] = useState(36);
  const [loadingVerseCount, setLoadingVerseCount] = useState(false);
  const [lookupBibleEs, setLookupBibleEs] = useState(initialSettings.bibleIdEs);
  const [lookupBibleEn, setLookupBibleEn] = useState(initialSettings.bibleIdEn);
  const [lookupStatus, setLookupStatus] = useState<{
    type: "idle" | "success" | "error";
    message?: string;
  }>({ type: "idle" });

  // Estado de configuración automática (00:00)
  const [autoEnabled, setAutoEnabled] = useState(initialSettings.autoEnabled);
  const [autoBibleEs, setAutoBibleEs] = useState(initialSettings.bibleIdEs);
  const [autoBibleEn, setAutoBibleEn] = useState(initialSettings.bibleIdEn);
  const [timezone, setTimezone] = useState(initialSettings.timezone);
  const [settingsStatus, setSettingsStatus] = useState<{
    type: "idle" | "saved" | "error";
    message?: string;
  }>({ type: "idle" });
  const [autoGenStatus, setAutoGenStatus] = useState<{
    type: "idle" | "info" | "error";
    message?: string;
  }>({ type: "idle" });

  const selectedBook = findBibleBook(bookId) ?? BIBLE_BOOKS[0];

  useEffect(() => {
    let cancelled = false;
    setLoadingVerseCount(true);
    getChapterVerseCountAction({
      bookId,
      chapter,
      bibleId: lookupBibleEs,
    })
      .then((res) => {
        if (cancelled) return;
        if (res.ok) {
          setVerseCount(res.count);
          setVerseStart((prev) => (prev > res.count ? 1 : prev));
          setVerseEnd((prev) => (prev !== "" && prev > res.count ? "" : prev));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingVerseCount(false);
      });

    return () => {
      cancelled = true;
    };
  }, [bookId, chapter, lookupBibleEs]);

  const handleBookChange = (nextBookId: string) => {
    setBookId(nextBookId);
    setChapter(1);
    setVerseStart(1);
    setVerseEnd("");
  };

  const handleChapterChange = (nextChapter: number) => {
    setChapter(nextChapter);
    setVerseStart(1);
    setVerseEnd("");
  };

  const handleLookup = () => {
    setLookupStatus({ type: "idle" });
    setSaveState("idle");
    startLookupTransition(async () => {
      const res = await lookupBiblePassageAction({
        bookId,
        chapter,
        verseStart,
        verseEnd: verseEnd === "" ? undefined : verseEnd,
        bibleIdEs: lookupBibleEs,
        bibleIdEn: lookupBibleEn,
      });

      if (!res.ok) {
        setLookupStatus({ type: "error", message: res.error });
        return;
      }

      setRefEs(res.referenceEs);
      setTextEs(res.textEs);
      setRefEn(res.referenceEn);
      setTextEn(res.textEn);
      setUsedBibleEs(res.bibleIdEs);
      setUsedBibleEn(res.bibleIdEn);
      setLookupStatus({
        type: "success",
        message: t("lookupLoaded", { passage: res.passageId }),
      });
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaveState("idle");
    setSaveErrorMsg(null);
    startSaveTransition(async () => {
      const result = await saveVerseAction({
        date,
        reference_es: refEs,
        text_es: textEs,
        reference_en: refEn || undefined,
        text_en: textEn || undefined,
        bible_id_es: usedBibleEs,
        bible_id_en: usedBibleEn,
      });
      if (result.ok) {
        setSaveState("saved");
        if (date === today) setSavedToday(true);
      } else {
        setSaveState("error");
        setSaveErrorMsg(result.error ?? t("saveError"));
      }
    });
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsStatus({ type: "idle" });
    startSettingsTransition(async () => {
      const res = await saveVerseSettingsAction({
        autoEnabled,
        bibleIdEs: autoBibleEs,
        bibleIdEn: autoBibleEn,
        timezone,
      });
      if (res.ok) {
        setSettingsStatus({ type: "saved", message: t("settingsSaved") });
      } else {
        setSettingsStatus({
          type: "error",
          message: res.error ?? t("settingsError"),
        });
      }
    });
  };

  const handleGenerateAutoNow = (force: boolean) => {
    setAutoGenStatus({ type: "idle" });
    startAutoTransition(async () => {
      const res = await generateAutoVerseNowAction({ date, force });
      if (!res.ok) {
        setAutoGenStatus({ type: "error", message: res.error });
        return;
      }
      if (res.result.status === "already_exists") {
        setAutoGenStatus({ type: "info", message: t("autoAlreadyExists") });
        return;
      }
      if (res.result.status === "disabled") {
        setAutoGenStatus({ type: "info", message: t("autoDisabledInfo") });
        return;
      }
      if (res.result.verses?.es) {
        setRefEs(res.result.verses.es.reference);
        setTextEs(res.result.verses.es.text);
        setUsedBibleEs(res.result.verses.es.bibleId);
      }
      if (res.result.verses?.en) {
        setRefEn(res.result.verses.en.reference);
        setTextEn(res.result.verses.en.text);
        setUsedBibleEn(res.result.verses.en.bibleId);
      }
      if (date === today) setSavedToday(true);
      setAutoGenStatus({ type: "info", message: t("autoGenerated") });
    });
  };

  const inputClass =
    "w-full rounded-lg border border-line bg-surface px-3 py-2 font-ui text-sm outline-none focus:border-olive";

  return (
    <div className="space-y-10">
      {/* Estado del día actual */}
      <div className="rounded-xl border border-line bg-surface/60 px-4 py-3 font-ui text-xs text-muted">
        {savedToday ? t("todayStatusSaved", { date: today }) : t("todayStatusPending", { date: today })}
      </div>

      {/* Buscador estructurado en API.Bible */}
      <section className="space-y-4 rounded-2xl border border-line bg-surface p-5">
        <div className="space-y-1">
          <h2 className="font-display text-xl text-ink">{t("lookupTitle")}</h2>
          <p className="font-ui text-xs text-muted">{t("lookupSubtitle")}</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <label className="block space-y-1 sm:col-span-2">
            <span className="font-ui text-xs uppercase tracking-widest text-muted">
              {t("book")}
            </span>
            <select
              className={inputClass}
              value={bookId}
              onChange={(e) => handleBookChange(e.target.value)}
            >
              {BIBLE_BOOKS.map((book) => (
                <option key={book.id} value={book.id}>
                  {locale === "en" ? book.nameEn : book.nameEs}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="font-ui text-xs uppercase tracking-widest text-muted">
              {t("chapter")}
            </span>
            <select
              className={inputClass}
              value={chapter}
              onChange={(e) => handleChapterChange(Number(e.target.value))}
            >
              {Array.from({ length: selectedBook.chapters }, (_, i) => i + 1).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="font-ui text-xs uppercase tracking-widest text-muted">
                {t("verseStart")}
              </span>
              <select
                className={inputClass}
                value={verseStart}
                disabled={loadingVerseCount}
                onChange={(e) => {
                  const nextStart = Number(e.target.value);
                  setVerseStart(nextStart);
                  if (verseEnd !== "" && verseEnd < nextStart) {
                    setVerseEnd("");
                  }
                }}
              >
                {Array.from({ length: verseCount }, (_, i) => i + 1).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-ui text-xs uppercase tracking-widest text-muted">
                {t("verseEnd")}
              </span>
              <select
                className={inputClass}
                value={verseEnd}
                disabled={loadingVerseCount}
                onChange={(e) =>
                  setVerseEnd(e.target.value === "" ? "" : Number(e.target.value))
                }
              >
                <option value="">—</option>
                {Array.from(
                  { length: Math.max(0, verseCount - verseStart + 1) },
                  (_, i) => verseStart + i
                ).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="font-ui text-xs uppercase tracking-widest text-muted">
              {t("versionEs")}
            </span>
            <select
              className={inputClass}
              value={lookupBibleEs}
              onChange={(e) => setLookupBibleEs(e.target.value)}
            >
              {SPANISH_BIBLES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.abbr} — {b.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="font-ui text-xs uppercase tracking-widest text-muted">
              {t("versionEn")}
            </span>
            <select
              className={inputClass}
              value={lookupBibleEn}
              onChange={(e) => setLookupBibleEn(e.target.value)}
            >
              {ENGLISH_BIBLES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.abbr} — {b.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleLookup}
            disabled={isLookingUp}
            className="rounded-full bg-terracotta px-5 py-2 font-ui text-sm text-white hover:opacity-90 disabled:opacity-50"
          >
            {isLookingUp ? t("lookingUp") : t("lookupButton")}
          </button>
          {lookupStatus.type === "success" && (
            <span className="font-ui text-xs text-olive">{lookupStatus.message}</span>
          )}
          {lookupStatus.type === "error" && (
            <span className="font-ui text-xs text-terracotta">{lookupStatus.message}</span>
          )}
        </div>
      </section>

      {/* Formulario principal de guardado manual */}
      <form onSubmit={handleSubmit} className="space-y-6">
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

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={isSavingVerse}
            className="rounded-full bg-olive px-6 py-2 font-ui text-sm text-white hover:opacity-90 disabled:opacity-50"
          >
            {isSavingVerse ? t("saving") : t("save")}
          </button>
          {saveState === "saved" && (
            <span className="font-ui text-sm text-olive">{t("saved")}</span>
          )}
          {saveState === "error" && (
            <span className="font-ui text-sm text-terracotta">{saveErrorMsg}</span>
          )}
        </div>
      </form>

      {/* Configuración automática de medianoche (00:00) */}
      <form
        onSubmit={handleSaveSettings}
        className="space-y-4 rounded-2xl border border-line bg-surface p-5"
      >
        <div className="space-y-1">
          <h2 className="font-display text-xl text-ink">{t("autoTitle")}</h2>
          <p className="font-ui text-xs text-muted">{t("autoSubtitle")}</p>
        </div>

        <label className="flex items-center gap-3 font-ui text-sm text-ink">
          <input
            type="checkbox"
            checked={autoEnabled}
            onChange={(e) => setAutoEnabled(e.target.checked)}
            className="h-4 w-4 accent-olive"
          />
          <span>{t("autoToggle")}</span>
        </label>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1">
            <span className="font-ui text-xs uppercase tracking-widest text-muted">
              {t("versionEs")}
            </span>
            <select
              className={inputClass}
              value={autoBibleEs}
              onChange={(e) => setAutoBibleEs(e.target.value)}
            >
              {SPANISH_BIBLES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.abbr} — {b.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="font-ui text-xs uppercase tracking-widest text-muted">
              {t("versionEn")}
            </span>
            <select
              className={inputClass}
              value={autoBibleEn}
              onChange={(e) => setAutoBibleEn(e.target.value)}
            >
              {ENGLISH_BIBLES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.abbr} — {b.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="font-ui text-xs uppercase tracking-widest text-muted">
              {t("timezone")}
            </span>
            <select
              className={inputClass}
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
            >
              {TIMEZONE_OPTIONS.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={isSavingSettings}
            className="rounded-full border border-olive px-5 py-2 font-ui text-sm text-olive hover:bg-olive hover:text-white transition-colors disabled:opacity-50"
          >
            {isSavingSettings ? t("saving") : t("saveSettings")}
          </button>

          <button
            type="button"
            disabled={isGeneratingAuto}
            onClick={() => handleGenerateAutoNow(false)}
            className="rounded-full border border-line px-4 py-2 font-ui text-xs text-muted hover:border-gold hover:text-ink transition-colors disabled:opacity-50"
          >
            {isGeneratingAuto ? t("generatingAuto") : t("generateAutoNow")}
          </button>

          <button
            type="button"
            disabled={isGeneratingAuto}
            onClick={() => handleGenerateAutoNow(true)}
            className="rounded-full border border-line px-4 py-2 font-ui text-xs text-muted hover:border-terracotta hover:text-terracotta transition-colors disabled:opacity-50"
          >
            {t("replaceWithAuto")}
          </button>
        </div>

        {settingsStatus.type === "saved" && (
          <p className="font-ui text-xs text-olive">{settingsStatus.message}</p>
        )}
        {settingsStatus.type === "error" && (
          <p className="font-ui text-xs text-terracotta">{settingsStatus.message}</p>
        )}
        {autoGenStatus.type === "info" && (
          <p className="font-ui text-xs text-olive">{autoGenStatus.message}</p>
        )}
        {autoGenStatus.type === "error" && (
          <p className="font-ui text-xs text-terracotta">{autoGenStatus.message}</p>
        )}
      </form>
    </div>
  );
}
