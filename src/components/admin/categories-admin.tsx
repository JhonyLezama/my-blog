"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { slugify } from "@/lib/slug";
import {
  createCategory,
  deleteCategory,
  updateCategory,
} from "@/app/[locale]/admin/categories/actions";

export type CategoryRow = {
  id: string;
  slug: string;
  name_es: string;
  name_en: string;
  icon: string;
  postsCount: number;
};

type FormState = {
  id?: string;
  nameEs: string;
  nameEn: string;
  slug: string;
  icon: string;
};

const ICON_OPTIONS = [
  { value: "sunrise", label: "Devocional", paths: ["M12 2v4", "m4.93 10.93 2.83-2.83", "M2 18h2", "M20 18h2", "m19.07 10.07-2.83-2.83", "M22 22H2", "m8 6 4-4 4 4", "M16 18a4 4 0 0 0-8 0"] },
  { value: "book-open", label: "Estudio/Biblia", paths: ["M12 7v14", "M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"] },
  { value: "heart-pulse", label: "Salud", paths: ["M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z", "M3.22 12H9.5l.7-1 2.1 4.5 2.1-7 1.1 3.5h5.29"] },
  { value: "message-circle-heart", label: "Testimonios", paths: ["M7.9 20A9 9 0 1 0 4 16.1L2 22Z", "M15.8 9.2a2.5 2.5 0 0 0-3.5 0l-.3.4-.35-.3a2.42 2.42 0 1 0-3.2 3.6l3.6 3.5 3.6-3.5c1.2-1.2 1.1-2.7.15-3.7Z"] },
  { value: "house-heart", label: "Familia", paths: ["M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8", "M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"] },
  { value: "newspaper", label: "Actualidad", paths: ["M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2", "M18 14h-8", "M15 18h-5", "M10 6h8v4h-8V6Z"] },
  { value: "scroll-text", label: "Profecía", paths: ["M15 12h-5", "M15 8h-5", "M19 17V5a2 2 0 0 0-2-2H4", "M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2"] },
] as const;

const emptyForm: FormState = { nameEs: "", nameEn: "", slug: "", icon: "" };

function CategoryIcon({ icon, className = "h-4 w-4" }: { icon: string; className?: string }) {
  const found = ICON_OPTIONS.find((o) => o.value === icon);
  if (!found) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
        <path d="M20.59 13.41 11 3.83a2 2 0 0 0-1.41-.59H4a2 2 0 0 0-2 2v5.59c0 .53.21 1.04.59 1.41l9.59 9.59a2 2 0 0 0 2.82 0l5.59-5.59a2 2 0 0 0 0-2.83Z" />
        <path d="M7 7h.01" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {found.paths.map((d) => <path key={d} d={d} />)}
    </svg>
  );
}

export function CategoriesAdmin({ locale, rows }: { locale: string; rows: CategoryRow[] }) {
  const t = useTranslations("adminCategories");
  const tNav = useTranslations("nav");
  const tBreadcrumbs = useTranslations("breadcrumbs");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [form, setForm] = useState<FormState | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function openCreate() { setError(null); setNotice(null); setForm({ ...emptyForm }); }
  function openEdit(row: CategoryRow) { setError(null); setNotice(null); setForm({ id: row.id, nameEs: row.name_es, nameEn: row.name_en, slug: row.slug, icon: row.icon }); }
  function closeForm() { if (!isPending) setForm(null); }

  function onNameEsChange(value: string) {
    setForm((prev) => {
      if (!prev) return prev;
      const shouldAutoSlug = !prev.id || prev.slug === slugify(prev.nameEs);
      return { ...prev, nameEs: value, slug: shouldAutoSlug ? slugify(value) : prev.slug };
    });
  }

  function submit() {
    if (!form) return;
    setError(null); setNotice(null);
    startTransition(async () => {
      const payload = { nameEs: form.nameEs, nameEn: form.nameEn, slug: form.slug, icon: form.icon };
      const result = form.id ? await updateCategory(form.id, payload) : await createCategory(payload);
      if (!result.ok) { setError(result.error ?? t("saveError")); return; }
      setForm(null); setNotice(t("saved")); router.refresh();
    });
  }

  function confirmDelete() {
    if (!deleteId) return;
    setError(null); setNotice(null);
    startTransition(async () => {
      const result = await deleteCategory(deleteId);
      if (!result.ok) { setError(result.error ?? t("deleteError")); return; }
      setDeleteId(null); router.refresh();
    });
  }

  const deletingRow = deleteId ? rows.find((r) => r.id === deleteId) : null;

  return (
    <section className="space-y-6">
      <Breadcrumbs ariaLabel={tBreadcrumbs("label")} items={[{ label: tNav("home"), href: "/" }, { label: tNav("admin"), href: "/admin" }, { label: t("title") }]} />

      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-4xl">{t("title")}</h1>
        <button type="button" onClick={openCreate} className="inline-flex items-center gap-2 rounded-full bg-olive px-5 py-2 font-ui text-sm text-white hover:opacity-90">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true"><path d="M12 5v14" /><path d="M5 12h14" /></svg>
          {t("new")}
        </button>
      </header>

      {error && <div className="rounded-lg border border-terracotta/30 bg-terracotta/10 p-4 font-ui text-sm text-terracotta">{error}</div>}
      {notice && <div className="rounded-lg border border-olive/30 bg-olive/10 p-4 font-ui text-sm text-olive">{notice}</div>}

      {rows.length === 0 ? (
        <p className="font-ui text-sm text-muted">{t("empty")}</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-olive/10 text-olive">
                  <CategoryIcon icon={row.icon} className="h-4 w-4" />
                </span>
                <div className="space-y-1">
                  <p className="font-display text-lg">{locale === "en" ? row.name_en : row.name_es}</p>
                  <p className="font-ui text-xs text-muted">{row.name_es} / {row.name_en} · <span className="text-ink/70">/{row.slug}</span> · {t("postsCount", { count: row.postsCount })}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button type="button" onClick={() => openEdit(row)} className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-olive transition-colors hover:border-olive hover:bg-olive/10" aria-label={t("edit")} title={t("edit")}>
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z" /></svg>
                </button>
                <button type="button" onClick={() => { setError(null); setNotice(null); setDeleteId(row.id); }} className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-terracotta transition-colors hover:border-terracotta hover:bg-terracotta/10" aria-label={t("delete")} title={t("delete")}>
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /><line x1="10" x2="10" y1="11" y2="17" /><line x1="14" x2="14" y1="11" y2="17" /></svg>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div>
        <Link href="/admin" className="inline-flex items-center gap-2 font-ui text-sm text-olive hover:underline">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true"><path d="m12 19-7-7 7-7" /><path d="M19 12H5" /></svg>
          {t("back")}
        </Link>
      </div>

      {form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg space-y-4 rounded-xl border border-line bg-surface p-6 shadow-xl">
            <h2 className="font-display text-xl">{form.id ? t("edit") : t("new")}</h2>

            <label className="block space-y-1">
              <span className="font-ui text-xs uppercase tracking-widest text-muted">{t("nameEs")}</span>
              <input value={form.nameEs} onChange={(e) => onNameEsChange(e.target.value)} className="w-full rounded-lg border border-line bg-surface px-3 py-2 font-ui text-sm outline-none focus:border-olive" />
            </label>

            <label className="block space-y-1">
              <span className="font-ui text-xs uppercase tracking-widest text-muted">{t("nameEn")}</span>
              <input value={form.nameEn} onChange={(e) => setForm((p) => (p ? { ...p, nameEn: e.target.value } : p))} className="w-full rounded-lg border border-line bg-surface px-3 py-2 font-ui text-sm outline-none focus:border-olive" />
            </label>

            <label className="block space-y-1">
              <span className="font-ui text-xs uppercase tracking-widest text-muted">{t("slug")}</span>
              <input value={form.slug} onChange={(e) => setForm((p) => (p ? { ...p, slug: e.target.value } : p))} className="w-full rounded-lg border border-line bg-surface px-3 py-2 font-ui text-sm outline-none focus:border-olive" />
            </label>

            <div className="space-y-2">
              <span className="block font-ui text-xs uppercase tracking-widest text-muted">{t("icon")}</span>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {ICON_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setForm((p) => (p ? { ...p, icon: opt.value } : p))}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 font-ui text-xs transition-colors ${form.icon === opt.value ? "border-olive bg-olive/10 text-olive" : "border-line text-muted hover:border-olive hover:text-olive"}`}
                  >
                    <CategoryIcon icon={opt.value} className="h-4 w-4" />
                    <span className="truncate">{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={closeForm} disabled={isPending} className="rounded-full border border-line px-4 py-2 font-ui text-sm text-muted hover:border-olive hover:text-ink disabled:opacity-50">{t("cancel")}</button>
              <button type="button" onClick={submit} disabled={isPending} className="rounded-full bg-olive px-5 py-2 font-ui text-sm text-white hover:opacity-90 disabled:opacity-50">{isPending ? t("saving") : t("save")}</button>
            </div>
          </div>
        </div>
      )}

      {deletingRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="w-full max-w-md space-y-4 rounded-xl border border-line bg-surface p-6 shadow-xl">
            <h2 className="font-display text-xl text-terracotta">{t("delete")}</h2>
            <p className="font-ui text-sm leading-relaxed text-muted">{t("deleteConfirm")}</p>
            <div className="rounded-lg border border-line bg-background/50 p-3">
              <p className="font-display text-base font-semibold">{locale === "en" ? deletingRow.name_en : deletingRow.name_es}</p>
              <p className="font-ui text-xs text-muted">{t("postsCount", { count: deletingRow.postsCount })}</p>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setDeleteId(null)} disabled={isPending} className="rounded-full border border-line px-4 py-2 font-ui text-sm text-muted hover:border-olive hover:text-ink disabled:opacity-50">{t("cancel")}</button>
              <button type="button" onClick={confirmDelete} disabled={isPending} className="rounded-full bg-terracotta px-5 py-2 font-ui text-sm text-white hover:opacity-90 disabled:opacity-50">{isPending ? t("saving") : t("confirm")}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}