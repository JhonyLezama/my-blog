import { requireAdminPage } from "@/lib/admin";
import type { Locale } from "@/lib/i18n";
import { fetchVerseOfTheDay } from "@/lib/verses";
import { fetchVerseSettings, getDateInTimezone } from "@/lib/verse-sync";
import { VerseEditor } from "@/components/admin/verse-editor";

export const dynamic = "force-dynamic";

export default async function AdminVersePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const supabase = await requireAdminPage(locale);

  const settings = await fetchVerseSettings(supabase);
  const today = getDateInTimezone(settings.timezone);

  const [verseEs, verseEn, exactTodayRes] = await Promise.all([
    fetchVerseOfTheDay(supabase, "es", today),
    fetchVerseOfTheDay(supabase, "en", today),
    supabase.from("verses").select("locale").eq("date", today),
  ]);

  const hasExactToday = (exactTodayRes.data?.length ?? 0) > 0;

  return (
    <section className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-1">
        <p className="font-ui text-sm uppercase tracking-widest text-terracotta">Aliento</p>
        <h1 className="font-display text-3xl">Versículo del día</h1>
        <p className="font-ui text-sm text-muted">
          Consulta un pasaje desde API.Bible en español e inglés, o configúralo manualmente.
          Si no cargas uno para el día, el modo automático lo consultará a las 00:00.
        </p>
      </header>

      <VerseEditor
        locale={locale as Locale}
        today={today}
        hasExactToday={hasExactToday}
        verseEs={verseEs}
        verseEn={verseEn}
        initialSettings={settings}
      />
    </section>
  );
}
