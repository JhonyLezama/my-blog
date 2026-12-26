import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { requireAdminPage } from "@/lib/admin";
import { SignOutButton } from "@/components/sign-out-button";
import { Breadcrumbs } from "@/components/breadcrumbs";

export const dynamic = "force-dynamic";

export default async function AdminPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const supabase = await requireAdminPage(locale, "/admin");

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, display_name")
    .eq("id", user!.id)
    .single();

  const [
    { count: totalPosts },
    { count: publishedPosts },
    { count: openReports },
    { count: totalSubscribers },
  ] = await Promise.all([
    supabase.from("posts").select("id", { count: "exact", head: true }),
    supabase
      .from("posts")
      .select("id", { count: "exact", head: true })
      .eq("status", "published"),
    supabase
      .from("comment_reports")
      .select("id", { count: "exact", head: true })
      .eq("status", "open"),
    supabase
      .from("newsletter_subscribers")
      .select("id", { count: "exact", head: true })
      .eq("status", "confirmed"),
  ]);

  return (
    <AdminContent
      name={profile?.display_name ?? user?.email ?? ""}
      role={profile?.role ?? "admin"}
      stats={{
        totalPosts: totalPosts ?? 0,
        publishedPosts: publishedPosts ?? 0,
        openReports: openReports ?? 0,
        subscribers: totalSubscribers ?? 0,
      }}
    />
  );
}

type AdminIconName =
  | "articles"
  | "comments"
  | "subscribers"
  | "analytics"
  | "verse"
  | "branding"
  | "categories";

const ADMIN_ICON_PATHS: Record<AdminIconName, string[]> = {
  articles: [
    "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z",
    "M14 2v6h6",
    "M8 13h8",
    "M8 17h5",
  ],
  comments: [
    "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z",
    "M8 9h8",
    "M8 13h5",
  ],
  subscribers: [
    "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z",
    "m22 7-10 5L2 7",
  ],
  analytics: ["M3 3v18h18", "M7 15v3", "M12 10v8", "M17 6v12"],
  verse: [
    "M4 19.5A2.5 2.5 0 0 1 6.5 17H20",
    "M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z",
  ],
  branding: [
    "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z",
    "m21 15-5-5L5 21",
    "M9 9h.01",
  ],
  categories: [
    "M20.59 13.41 11 3.83a2 2 0 0 0-1.41-.59H4a2 2 0 0 0-2 2v5.59c0 .53.21 1.04.59 1.41l9.59 9.59a2 2 0 0 0 2.82 0l5.59-5.59a2 2 0 0 0 0-2.83Z",
    "M7 7h.01",
  ],
};

function AdminCardIcon({ name }: { name: AdminIconName }) {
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
      {ADMIN_ICON_PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

type CardTone = "olive" | "terracotta" | "gold";

const CARD_TONES: Record<
  CardTone,
  { badge: string; hover: string; glow: string; arrow: string; title: string }
> = {
  olive: {
    badge: "bg-olive/10 text-olive",
    hover: "hover:border-olive/70",
    glow: "hover:shadow-[0_0_14px_-4px_color-mix(in_srgb,var(--color-olive)_55%,transparent)]",
    arrow: "text-olive",
    title: "group-hover:text-olive",
  },
  terracotta: {
    badge: "bg-terracotta/10 text-terracotta",
    hover: "hover:border-terracotta/70",
    glow: "hover:shadow-[0_0_14px_-4px_color-mix(in_srgb,var(--color-terracotta)_55%,transparent)]",
    arrow: "text-terracotta",
    title: "group-hover:text-terracotta",
  },
  gold: {
    badge: "bg-gold/10 text-gold",
    hover: "hover:border-gold/70",
    glow: "hover:shadow-[0_0_14px_-4px_color-mix(in_srgb,var(--color-gold)_55%,transparent)]",
    arrow: "text-gold",
    title: "group-hover:text-gold",
  },
};

function StatCard({
  label,
  value,
  note,
  icon,
  tone = "olive",
}: {
  label: string;
  value: number;
  note: string;
  icon: AdminIconName;
  tone?: CardTone;
}) {
  const styles = CARD_TONES[tone];

  return (
    <div className="flex h-full min-w-0 flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 font-ui text-[11px] uppercase leading-snug tracking-wider text-muted sm:text-xs">
          {label}
        </p>
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:h-9 sm:w-9 ${styles.badge}`}
        >
          <AdminCardIcon name={icon} />
        </span>
      </div>
      <div className="min-w-0">
        <p className="font-display text-2xl leading-none sm:text-3xl">{value}</p>
        <p className="mt-2 font-ui text-xs leading-snug text-muted">{note}</p>
      </div>
    </div>
  );
}

function SectionCard({
  href,
  title,
  description,
  icon,
  tone = "olive",
}: {
  href: string;
  title: string;
  description: string;
  icon: AdminIconName;
  tone?: CardTone;
}) {
  const styles = CARD_TONES[tone];

  return (
    <Link
      href={href}
      className={`group flex h-full min-w-0 flex-col gap-3 rounded-xl border border-line bg-surface p-4 transition-[border-color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-olive/50 sm:p-5 ${styles.hover} ${styles.glow}`}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:h-9 sm:w-9 ${styles.badge}`}
        >
          <AdminCardIcon name={icon} />
        </span>
        <span className={`font-ui text-sm ${styles.arrow}`} aria-hidden="true">
          →
        </span>
      </div>
      <div className="min-w-0">
        <h2
          className={`font-display text-base leading-snug sm:text-lg ${styles.title}`}
        >
          {title}
        </h2>
        <p className="mt-2 font-ui text-xs leading-relaxed text-muted">
          {description}
        </p>
      </div>
    </Link>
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
  const tBreadcrumbs = useTranslations("breadcrumbs");
  const tArticles = useTranslations("adminArticles");
  const tComments = useTranslations("adminComments");
  const tSubs = useTranslations("adminSubscribers");
  const tAnalytics = useTranslations("adminAnalytics");
  const tVerse = useTranslations("adminVerse");
  const tBranding = useTranslations("adminBranding");
  const tCategories = useTranslations("adminCategories");

  return (
    <section className="space-y-8">
      <Breadcrumbs
        ariaLabel={tBreadcrumbs("label")}
        items={[
          { label: tNav("home"), href: "/" },
          { label: tNav("admin") },
        ]}
      />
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
      <div className="grid auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard
          label={tArticles("title")}
          value={stats.totalPosts}
          note={`${stats.publishedPosts} ${tArticles("published").toLowerCase()}`}
          icon="articles"
        />
        <StatCard
          label={tComments("title")}
          value={stats.openReports}
          note={
            stats.openReports === 1
              ? "1 reporte abierto"
              : `${stats.openReports} reportes abiertos`
          }
          icon="comments"
          tone="terracotta"
        />
        <StatCard
          label={tSubs("title")}
          value={stats.subscribers}
          note="Confirmados en la newsletter"
          icon="subscribers"
        />
      </div>

      {/* Secciones de administración */}
      <div className="grid auto-rows-fr gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        <SectionCard
          href="/admin/articles"
          title={tArticles("title")}
          description="Crear, editar, filtrar y eliminar publicaciones del blog."
          icon="articles"
        />
        <SectionCard
          href="/admin/categories"
          title={tCategories("title")}
          description={tCategories("desc")}
          icon="categories"
          tone="gold"
        />
        <SectionCard
          href="/admin/comments"
          title={tComments("title")}
          description="Moderar comentarios, ocultar y atender reportes de la comunidad."
          icon="comments"
          tone="terracotta"
        />
        <SectionCard
          href="/admin/subscribers"
          title={tSubs("title")}
          description="Consultar la lista de suscriptores y estados de confirmación."
          icon="subscribers"
        />
        <SectionCard
          href="/admin/analytics"
          title={tAnalytics("title")}
          description={tAnalytics("desc")}
          icon="analytics"
          tone="terracotta"
        />
        <SectionCard
          href="/admin/verse"
          title={tVerse("title")}
          description="Editar la cita bíblica o reflexión que aparece en la portada."
          icon="verse"
          tone="gold"
        />
        <SectionCard
          href="/admin/branding"
          title={tBranding("title")}
          description={tBranding("desc")}
          icon="branding"
        />
      </div>
    </section>
  );
}
