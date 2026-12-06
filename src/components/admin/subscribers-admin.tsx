import Link from "next/link";
import { useTranslations } from "next-intl";
import { Breadcrumbs } from "../breadcrumbs";
import {
  type SubscriberFilter,
  type SubscriberRow,
} from "../../lib/newsletter-admin";
import type { Locale } from "../../lib/i18n";

interface SubscribersAdminProps {
  locale: Locale;
  filter: SubscriberFilter;
  rows: SubscriberRow[];
  failed: boolean;
}

const FILTERS: SubscriberFilter[] = ["all", "pending", "confirmed", "unsubscribed"];

function formatDate(value: string | null, locale: Locale): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

export function SubscribersAdmin({ locale, filter, rows, failed }: SubscribersAdminProps) {
  const t = useTranslations("adminSubscribers");
  const tNav = useTranslations("nav");
  const tBreadcrumbs = useTranslations("breadcrumbs");

  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <Breadcrumbs
          ariaLabel={tBreadcrumbs("label")}
          items={[
            { label: tNav("home"), href: "/" },
            { label: tNav("admin"), href: "/admin" },
            { label: t("title") },
          ]}
        />
        <h1 className="font-display text-4xl">{t("title")}</h1>
      </div>

      <nav className="flex flex-wrap gap-2 font-ui text-sm">
        {FILTERS.map((item) => (
          <Link
            key={item}
            href={item === "all" ? "?status=all" : `?status=${item}`}
            className={`rounded-full border px-4 py-1.5 transition-colors ${
              filter === item
                ? "border-olive bg-olive text-white"
                : "border-line text-muted hover:border-olive hover:text-olive"
            }`}
          >
            {t(item)}
          </Link>
        ))}
      </nav>

      {failed ? (
        <p role="alert" className="font-ui text-sm text-terracotta">{t("error")}</p>
      ) : rows.length === 0 ? (
        <p className="font-ui text-sm text-muted">{t("empty")}</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full text-left font-ui text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="p-3">{t("email")}</th>
                <th className="p-3">{t("status")}</th>
                <th className="p-3">{t("subscribed")}</th>
                <th className="p-3">{t("confirmedAt")}</th>
                <th className="p-3">{t("unsubscribedAt")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-line last:border-0">
                  <td className="p-3">{row.email}</td>
                  <td className="p-3">{t(row.status)}</td>
                  <td className="p-3 text-muted">{formatDate(row.created_at, locale)}</td>
                  <td className="p-3 text-muted">{formatDate(row.confirmed_at, locale)}</td>
                  <td className="p-3 text-muted">{formatDate(row.unsubscribed_at, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
