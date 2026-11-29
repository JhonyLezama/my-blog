import { requireAdminPage } from "../../../../lib/admin";
import { isLocale } from "../../../../lib/i18n";
import {
  normalizeSubscriberStatus,
  type SubscriberRow,
} from "../../../../lib/newsletter-admin";
import { SubscribersAdmin } from "../../../../components/admin/subscribers-admin";

export default async function AdminSubscribersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const supabase = await requireAdminPage(locale);

  const { status: rawStatus } = await searchParams;
  const filter = normalizeSubscriberStatus(rawStatus);

  let query = supabase
    .from("newsletter_subscribers")
    .select("id, email, locale, status, created_at, confirmed_at, unsubscribed_at")
    .order("created_at", { ascending: false });
  if (filter !== "all") query = query.eq("status", filter);

  const { data, error } = await query;

  return (
    <SubscribersAdmin
      locale={locale}
      filter={filter}
      rows={((data ?? []) as unknown as SubscriberRow[])}
      failed={Boolean(error)}
    />
  );
}
