import { requireAdminPage } from "@/lib/admin";
import { fetchVerseOfTheDay, DEFAULT_VERSES } from "@/lib/verses";
import { VerseEditor } from "@/components/admin/verse-editor";

export const dynamic = "force-dynamic";

export default async function AdminVersePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const supabase = await requireAdminPage(locale);

  const today = new Date().toISOString().slice(0, 10);

  const [verseEs, verseEn] = await Promise.all([
    fetchVerseOfTheDay(supabase, "es", today),
    fetchVerseOfTheDay(supabase, "en", today),
  ]);

  return (
    <section className="mx-auto max-w-2xl space-y-8">
      <header className="space-y-1">
        <p className="font-ui text-sm uppercase tracking-widest text-terracotta">Aliento</p>
        <h1 className="font-display text-3xl">Versículo del día</h1>
        <p className="font-ui text-sm text-muted">
          Este texto aparece en la portada del blog. Se usará el más reciente
          igual o anterior a la fecha seleccionada.
        </p>
      </header>

      <VerseEditor verseEs={verseEs} verseEn={verseEn} />
    </section>
  );
}
