import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { isLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

interface ArticleRow {
  id: string;
  status: string;
  updated_at: string;
  post_translations: Array<{ locale: string; title: string; slug: string; is_published: boolean }>;
}

export default async function ArticlesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const supabase = await createClient();
  const { data } = await supabase
    .from("posts")
    .select(
      "id, status, updated_at, published_at, scheduled_for, post_translations(locale, title, slug, is_published)"
    )
    .order("updated_at", { ascending: false });

  const rows = (data ?? []) as unknown as ArticleRow[];

  return <ArticlesView locale={locale} rows={rows} />;
}

function ArticlesView({
  locale,
  rows,
}: {
  locale: string;
  rows: ArticleRow[];
}) {
  const t = useTranslations("adminArticles");

  return (
    <section className="space-y-6">
      <header className="flex items-center justify-between gap-4">
        <div>
          <p className="font-ui text-sm uppercase tracking-widest text-terracotta">Aliento</p>
          <h1 className="font-display text-4xl">{t("title")}</h1>
        </div>
        <Link
          href="/admin/articles/new"
          className="rounded-full bg-olive px-5 py-2 font-ui text-sm text-white hover:opacity-90"
        >
          {t("new")}
        </Link>
      </header>

      {rows.length === 0 ? (
        <p className="font-ui text-sm text-muted">{t("empty")}</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {rows.map((row) => {
            const translation =
              row.post_translations?.find((item) => item.locale === locale) ??
              row.post_translations?.[0];
            return (
              <li key={row.id} className="flex items-center justify-between gap-4 p-5">
                <div>
                  <p className="font-display text-lg">{translation?.title ?? "—"}</p>
                  <p className="font-ui text-xs text-muted">
                    {t("status")}: {t(row.status)} · {t("updated")}{" "}
                    {new Date(row.updated_at).toLocaleDateString(locale)}
                  </p>
                </div>
                <Link
                  href={`/admin/articles/${row.id}`}
                  className="font-ui text-sm text-olive hover:underline"
                >
                  {t("edit")} →
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <Link href="/admin" className="font-ui text-sm text-olive hover:underline">
        ← {t("back")}
      </Link>
    </section>
  );
}
