import { redirect } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { SignOutButton } from "@/components/sign-out-button";

export const dynamic = "force-dynamic";

export default async function AdminPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/auth/signin?next=/${locale}/admin`);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, display_name")
    .eq("id", user.id)
    .single();

  const [
    { count: totalPosts },
    { count: publishedPosts },
    { count: openReports },
    { count: totalSubscribers },
  ] = await Promise.all([
    supabase.from("posts").select("id", { count: "exact", head: true }),
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabase.from("comment_reports").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("newsletter_subscribers").select("id", { count: "exact", head: true }).eq("status", "confirmed"),
  ]);

  return (
    <AdminContent
      name={profile?.display_name ?? user.email ?? ""}
      role={profile?.role ?? "reader"}
      stats={{
        totalPosts: totalPosts ?? 0,
        publishedPosts: publishedPosts ?? 0,
        openReports: openReports ?? 0,
        subscribers: totalSubscribers ?? 0,
      }}
    />
  );
}

function AdminContent({
  name,
  role,
  stats,
}: {
  name: string;
  role: string;
  stats: {
    totalPosts: number;
    publishedPosts: number;
    openReports: number;
    subscribers: number;
  };
}) {
  const tNav = useTranslations("nav");
  const tArticles = useTranslations("adminArticles");
  const tComments = useTranslations("adminComments");
  const tSubs = useTranslations("adminSubscribers");
  const tAnalytics = useTranslations("adminAnalytics");
  const tVerse = useTranslations("adminVerse");
  const tBranding = useTranslations("adminBranding");
  const tAccess = useTranslations("access");

  return (
    <section className="space-y-8">
      {role !== "admin" && (
        <div
          role="alert"
          className="rounded-xl border border-terracotta/40 bg-terracotta/10 px-4 py-3 font-ui text-sm text-ink"
        >
          {tAccess("readerBanner", { role })}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-ui text-sm uppercase tracking-widest text-terracotta">Panel</p>
          <h1 className="font-display text-4xl">Administración</h1>
        </div>
        <Link
          href="/admin/articles/new"
          className="rounded-full bg-olive px-5 py-2 font-ui text-sm text-white hover:opacity-90"
        >
          + {tArticles("new")}
        </Link>
      </div>

      {/* Tarjeta de sesión activa */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface p-6">
        <div>
          <p className="font-ui text-xs uppercase tracking-wider text-muted">Sesión activa</p>
          <p className="font-display text-2xl">{name}</p>
          <p className="mt-1 font-ui text-xs text-muted">
            Rol: <span className="font-medium capitalize text-ink">{role}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="rounded-full border border-line px-4 py-1.5 font-ui text-xs text-muted hover:border-olive hover:text-ink transition-colors"
          >
            ← {tNav("home")}
          </Link>
          <SignOutButton variant="danger" />
        </div>
      </div>

      {/* Métricas rápidas */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="font-ui text-xs uppercase tracking-wider text-muted">{tArticles("title")}</p>
          <p className="mt-2 font-display text-3xl">{stats.totalPosts}</p>
          <p className="mt-1 font-ui text-xs text-muted">
            {stats.publishedPosts} {tArticles("published").toLowerCase()}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="font-ui text-xs uppercase tracking-wider text-muted">{tComments("title")}</p>
          <p className="mt-2 font-display text-3xl">{stats.openReports}</p>
          <p className="mt-1 font-ui text-xs text-muted">
            {stats.openReports === 1 ? "1 reporte abierto" : `${stats.openReports} reportes abiertos`}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="font-ui text-xs uppercase tracking-wider text-muted">{tSubs("title")}</p>
          <p className="mt-2 font-display text-3xl">{stats.subscribers}</p>
          <p className="mt-1 font-ui text-xs text-muted">Confirmados en la newsletter</p>
        </div>
      </div>

      {/* Secciones de administración */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          href="/admin/articles"
          className="group rounded-xl border border-line bg-surface p-5 transition-colors hover:border-olive"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg group-hover:text-olive">{tArticles("title")}</h2>
            <span className="font-ui text-sm text-olive">→</span>
          </div>
          <p className="mt-2 font-ui text-xs text-muted">
            Crear, editar, filtrar y eliminar publicaciones del blog.
          </p>
        </Link>

        <Link
          href="/admin/comments"
          className="group rounded-xl border border-line bg-surface p-5 transition-colors hover:border-olive"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg group-hover:text-olive">{tComments("title")}</h2>
            <span className="font-ui text-sm text-olive">→</span>
          </div>
          <p className="mt-2 font-ui text-xs text-muted">
            Moderar comentarios, ocultar y atender reportes de la comunidad.
          </p>
        </Link>

        <Link
          href="/admin/subscribers"
          className="group rounded-xl border border-line bg-surface p-5 transition-colors hover:border-olive"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg group-hover:text-olive">{tSubs("title")}</h2>
            <span className="font-ui text-sm text-olive">→</span>
          </div>
          <p className="mt-2 font-ui text-xs text-muted">
            Consultar la lista de suscriptores y estados de confirmación.
          </p>
        </Link>

        <Link
          href="/admin/analytics"
          className="group rounded-xl border border-line bg-surface p-5 transition-colors hover:border-olive"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg group-hover:text-olive">{tAnalytics("title")}</h2>
            <span className="font-ui text-sm text-olive">→</span>
          </div>
          <p className="mt-2 font-ui text-xs text-muted">
            {tAnalytics("desc")}
          </p>
        </Link>

        <Link
          href="/admin/verse"
          className="group rounded-xl border border-line bg-surface p-5 transition-colors hover:border-gold"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg group-hover:text-gold">{tVerse("title")}</h2>
            <span className="font-ui text-sm text-gold">→</span>
          </div>
          <p className="mt-2 font-ui text-xs text-muted">
            Editar la cita bíblica o reflexión que aparece en la portada.
          </p>
        </Link>

        <Link
          href="/admin/branding"
          className="group rounded-xl border border-line bg-surface p-5 transition-colors hover:border-olive"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg group-hover:text-olive">{tBranding("title")}</h2>
            <span className="font-ui text-sm text-olive">→</span>
          </div>
          <p className="mt-2 font-ui text-xs text-muted">
            {tBranding("desc")}
          </p>
        </Link>
      </div>
    </section>
  );
}
