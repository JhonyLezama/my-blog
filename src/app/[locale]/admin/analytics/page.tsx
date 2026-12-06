import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { requireAdminPage } from "@/lib/admin";
import { isLocale } from "@/lib/i18n";
import { formatReadingMinutes } from "@/lib/analytics";
import { Breadcrumbs } from "@/components/breadcrumbs";

export const dynamic = "force-dynamic";

type RawNumber = number | string | null;

interface TotalsRow {
  total_views: RawNumber;
  total_seconds: RawNumber;
  avg_seconds: RawNumber;
  unique_posts: RawNumber;
}

interface TopPostRow {
  post_slug: string;
  locale: string;
  views: RawNumber;
  total_seconds: RawNumber;
  avg_seconds: RawNumber;
  unique_sessions: RawNumber;
}

interface SessionsTotalsRow {
  total_sessions: RawNumber;
  home_only_sessions: RawNumber;
  multi_page_sessions: RawNumber;
  avg_pages: RawNumber;
}

interface DayRow {
  day: string;
  views: RawNumber;
}

interface HourRow {
  hour: RawNumber;
  views: RawNumber;
}

interface LocationRow {
  country: string | null;
  city: string | null;
  views: RawNumber;
}

const EMPTY_TOTALS: TotalsRow = {
  total_views: 0,
  total_seconds: 0,
  avg_seconds: 0,
  unique_posts: 0,
};

const EMPTY_SESSIONS: SessionsTotalsRow = {
  total_sessions: 0,
  home_only_sessions: 0,
  multi_page_sessions: 0,
  avg_pages: 0,
};

function asNumber(value: RawNumber): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function formatCount(value: RawNumber, locale: string): string {
  return new Intl.NumberFormat(locale).format(asNumber(value));
}

function formatAverage(value: RawNumber, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(asNumber(value));
}

function formatDay(value: string, locale: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export default async function AdminAnalyticsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const supabase = await requireAdminPage(locale);

  const t = await getTranslations({ locale, namespace: "adminAnalytics" });
  const tNav = await getTranslations({ locale, namespace: "nav" });
  const tBreadcrumbs = await getTranslations({ locale, namespace: "breadcrumbs" });

  const [totalsRes, sessionsRes, topRes, dayRes, hourRes, locationRes] = await Promise.all([
    supabase.rpc("analytics_totals"),
    supabase.rpc("analytics_sessions_totals"),
    supabase.rpc("analytics_top_posts", { limit_count: 10 }),
    supabase.rpc("analytics_by_day", { days: 30 }),
    supabase.rpc("analytics_by_hour"),
    supabase.rpc("analytics_by_location", { limit_count: 10 }),
  ]);

  const errors = [totalsRes, sessionsRes, topRes, dayRes, hourRes, locationRes]
    .map((result) => result.error?.message)
    .filter((message): message is string => Boolean(message));
  const hasError = errors.length > 0;

  const totals = ((totalsRes.data ?? [])[0] ?? EMPTY_TOTALS) as TotalsRow;
  const sessions = ((sessionsRes.data ?? [])[0] ?? EMPTY_SESSIONS) as SessionsTotalsRow;
  const topPosts = (topRes.data ?? []) as TopPostRow[];
  const days = (dayRes.data ?? []) as DayRow[];
  const hours = (hourRes.data ?? []) as HourRow[];
  const locations = (locationRes.data ?? []) as LocationRow[];

  const totalViews = asNumber(totals.total_views);
  const totalSessions = asNumber(sessions.total_sessions);

  return (
    <section className="space-y-8">
      <header className="space-y-2">
        <Breadcrumbs
          ariaLabel={tBreadcrumbs("label")}
          items={[
            { label: tNav("home"), href: "/" },
            { label: tNav("admin"), href: "/admin" },
            { label: t("title") },
          ]}
        />
        <h1 className="font-display text-4xl">{t("title")}</h1>
        <p className="font-ui text-sm text-muted">{t("desc")}</p>
      </header>

      {hasError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 p-4 text-red-800"
        >
          <p className="font-ui text-sm">{t("errorLoading")}</p>
          <p className="mt-2 font-ui text-xs opacity-80">{errors[0]}</p>
        </div>
      ) : null}

      {!hasError && totalViews === 0 && totalSessions === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-surface p-10 text-center">
          <p className="font-ui text-sm text-muted">{t("noData")}</p>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label={t("totalViews")}
              value={formatCount(totals.total_views, locale)}
              icon={<EyeIcon />}
            />
            <StatCard
              label={t("totalMinutes")}
              value={formatReadingMinutes(asNumber(totals.total_seconds))}
              icon={<ClockIcon />}
            />
            <StatCard
              label={t("avgMinutes")}
              value={formatReadingMinutes(asNumber(totals.avg_seconds))}
              icon={<ChartIcon />}
            />
            <StatCard
              label={t("uniquePosts")}
              value={formatCount(totals.unique_posts, locale)}
              icon={<BookIcon />}
            />
            <StatCard
              label={t("uniqueSessions")}
              value={formatCount(sessions.total_sessions, locale)}
              icon={<UsersIcon />}
            />
            <StatCard
              label={t("homeOnlySessions")}
              value={formatCount(sessions.home_only_sessions, locale)}
              icon={<HomeIcon />}
            />
            <StatCard
              label={t("avgPages")}
              value={formatAverage(sessions.avg_pages, locale)}
              icon={<ChartIcon />}
            />
            <StatCard
              label={t("multiPageSessions")}
              value={formatCount(sessions.multi_page_sessions, locale)}
              icon={<LayersIcon />}
            />
          </div>

          <section className="space-y-3">
            <h2 className="font-display text-2xl">{t("topPosts")}</h2>
            {topPosts.length === 0 ? (
              hasError ? null : <p className="font-ui text-sm text-muted">{t("noData")}</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-line bg-surface">
                <table className="w-full text-left font-ui text-sm">
                  <thead className="border-b border-line text-xs uppercase tracking-wider text-muted">
                    <tr>
                      <th className="p-3">{t("topPosts")}</th>
                      <th className="p-3">{t("views")}</th>
                      <th className="p-3">{t("sessions")}</th>
                      <th className="p-3">{t("avg")}</th>
                      <th className="p-3">{t("total")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topPosts.map((post) => (
                      <tr
                        key={`${post.post_slug}-${post.locale}`}
                        className="border-b border-line last:border-0"
                      >
                        <td className="p-3">
                          <span className="font-medium">{post.post_slug}</span>
                          <span className="ml-2 rounded-full border border-line px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted">
                            {post.locale}
                          </span>
                        </td>
                        <td className="p-3">{formatCount(post.views, locale)}</td>
                        <td className="p-3 text-muted">
                          {formatCount(post.unique_sessions, locale)}
                        </td>
                        <td className="p-3 text-muted">
                          {formatReadingMinutes(asNumber(post.avg_seconds))}
                        </td>
                        <td className="p-3 text-muted">
                          {formatReadingMinutes(asNumber(post.total_seconds))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl">{t("byDay")}</h2>
            <div className="rounded-xl border border-line bg-surface p-5">
              <DayChart days={days} locale={locale} />
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl">{t("byHour")}</h2>
            <div className="rounded-xl border border-line bg-surface p-5">
              <HourChart hours={hours} />
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl">{t("byLocation")}</h2>
            {locations.length === 0 ? (
              hasError ? null : <p className="font-ui text-sm text-muted">{t("noData")}</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-line bg-surface">
                <table className="w-full text-left font-ui text-sm">
                  <thead className="border-b border-line text-xs uppercase tracking-wider text-muted">
                    <tr>
                      <th className="p-3">{t("country")}</th>
                      <th className="p-3">{t("city")}</th>
                      <th className="p-3">{t("views")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {locations.map((row, index) => (
                      <tr
                        key={`${row.country ?? "unknown"}-${row.city ?? "unknown"}-${index}`}
                        className="border-b border-line last:border-0"
                      >
                        <td className="p-3">{row.country ?? "—"}</td>
                        <td className="p-3">{row.city ?? "—"}</td>
                        <td className="p-3">{formatCount(row.views, locale)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </section>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="font-ui text-xs uppercase tracking-wider text-muted">{label}</p>
        <span className="text-olive">{icon}</span>
      </div>
      <p className="mt-2 font-display text-3xl">{value}</p>
    </div>
  );
}

function DayChart({ days, locale }: { days: DayRow[]; locale: string }) {
  const max = Math.max(1, ...days.map((row) => asNumber(row.views)));

  return (
    <div>
      <div className="flex h-40 items-end gap-1">
        {days.map((row) => {
          const views = asNumber(row.views);
          return (
            <div
              key={row.day}
              className="group flex h-full flex-1 items-end"
              title={`${formatDay(row.day, locale)}: ${views}`}
            >
              <div
                className="w-full rounded-t bg-olive/70 transition-colors group-hover:bg-olive"
                style={{ height: `${(views / max) * 100}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1">
        {days.map((row, index) => (
          <span
            key={row.day}
            className="flex-1 text-center font-ui text-[10px] text-muted"
          >
            {index % 5 === 0 || index === days.length - 1
              ? formatDay(row.day, locale)
              : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

function HourChart({ hours }: { hours: HourRow[] }) {
  const max = Math.max(1, ...hours.map((row) => asNumber(row.views)));

  return (
    <div>
      <div className="flex h-40 items-end gap-1">
        {hours.map((row) => {
          const hour = asNumber(row.hour);
          const views = asNumber(row.views);
          return (
            <div
              key={hour}
              className="group flex h-full flex-1 items-end"
              title={`${String(hour).padStart(2, "0")}:00 · ${views}`}
            >
              <div
                className="w-full rounded-t bg-terracotta/70 transition-colors group-hover:bg-terracotta"
                style={{ height: `${(views / max) * 100}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1">
        {hours.map((row) => {
          const hour = asNumber(row.hour);
          return (
            <span
              key={hour}
              className="flex-1 text-center font-ui text-[10px] text-muted"
            >
              {hour % 3 === 0 ? String(hour).padStart(2, "0") : ""}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function EyeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function ChartIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M4 20V10" />
      <path d="M10 20V4" />
      <path d="M16 20v-7" />
      <path d="M22 20H2" />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M12 6.5C10.5 5 8.5 4.5 6 4.5V19c2.5 0 4.5.5 6 2 1.5-1.5 3.5-2 6-2V4.5c-2.5 0-4.5.5-6 2Z" />
      <path d="M12 6.5V21" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function HomeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="m3 10 9-7 9 7" />
      <path d="M5 9v11h14V9" />
      <path d="M9 20v-6h6v6" />
    </svg>
  );
}

function LayersIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="m12 2 9 5-9 5-9-5 9-5Z" />
      <path d="m3 12 9 5 9-5" />
      <path d="m3 17 9 5 9-5" />
    </svg>
  );
}
