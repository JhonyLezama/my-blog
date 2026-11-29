import Link from "next/link";
import { redirect } from "next/navigation";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/server";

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

  return <AdminContent name={profile?.display_name ?? user.email ?? ""} role={profile?.role ?? "reader"} locale={locale} />;
}

function AdminContent({
  name,
  role,
  locale,
}: {
  name: string;
  role: string;
  locale: string;
}) {
  const t = useTranslations("nav");
  const tc = useTranslations("adminComments");
  const ts = useTranslations("adminSubscribers");

  return (
    <section className="space-y-6">
      <div>
        <p className="font-ui text-sm uppercase tracking-widest text-terracotta">Panel</p>
        <h1 className="font-display text-4xl">Administración</h1>
      </div>

      <div className="rounded-xl border border-line bg-surface p-6">
        <p className="font-ui text-sm text-muted">Sesión activa</p>
        <p className="font-display text-xl">{name}</p>
        <p className="mt-1 font-ui text-xs text-muted">Rol: {role}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link href={`/${locale}/admin/articles`} className="rounded-xl border border-line p-5 transition-colors hover:border-olive">
          <h2 className="font-display text-lg">Artículos</h2>
          <p className="font-ui text-sm text-muted">Crear, editar y publicar →</p>
        </Link>
        <Link href={`/${locale}/admin/comments`} className="rounded-xl border border-line p-5 transition-colors hover:border-olive">
          <h2 className="font-display text-lg">{tc("title")}</h2>
          <p className="font-ui text-sm text-muted">{tc("reports")} →</p>
        </Link>
        <Link href={`/${locale}/admin/subscribers`} className="rounded-xl border border-line p-5 transition-colors hover:border-olive">
          <h2 className="font-display text-lg">{ts("title")}</h2>
          <p className="font-ui text-sm text-muted">{ts("all")} →</p>
        </Link>
      </div>

      <Link href={`/${locale}`} className="font-ui text-sm text-olive hover:underline">
        ← {t("home")}
      </Link>
    </section>
  );
}
