import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default async function AdminPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/signin?next=/admin");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, display_name")
    .eq("id", user.id)
    .single();

  return (
    <section className="space-y-6">
      <div>
        <p className="font-ui text-sm uppercase tracking-widest text-terracotta">Panel</p>
        <h1 className="font-display text-4xl">Administración</h1>
      </div>

      <div className="rounded-xl border border-line bg-surface p-6">
        <p className="font-ui text-sm text-muted">Sesión activa</p>
        <p className="font-display text-xl">{profile?.display_name ?? user.email}</p>
        <p className="mt-1 font-ui text-xs text-muted">Rol: {profile?.role ?? "reader"}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-line p-5">
          <h2 className="font-display text-lg">Artículos</h2>
          <p className="font-ui text-sm text-muted">Disponible en Fase 2</p>
        </div>
        <div className="rounded-xl border border-line p-5">
          <h2 className="font-display text-lg">Comentarios</h2>
          <p className="font-ui text-sm text-muted">Disponible en Fase 3</p>
        </div>
      </div>

      <Link href="/" className="font-ui text-sm text-olive hover:underline">
        ← Volver a la portada
      </Link>
    </section>
  );
}
