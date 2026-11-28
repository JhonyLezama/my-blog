import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <section className="space-y-8">
      <div className="space-y-3">
        <p className="font-ui text-sm uppercase tracking-[0.2em] text-terracotta">
          Blog personal
        </p>
        <h1 className="font-display text-5xl leading-tight sm:text-6xl">
          Palabras que dan <span className="text-olive">aliento</span>
        </h1>
        <p className="max-w-2xl text-lg leading-relaxed text-muted">
          Reflexiones, testimonios y consejos de salud desde la fe adventista.
          Este es el espacio donde compartir lo aprendido y lo vivido.
        </p>
      </div>

      <div className="rounded-xl border border-line bg-surface p-6">
        <h2 className="font-display text-2xl">Estado de la Fase 0</h2>
        <ul className="mt-4 space-y-2 font-ui text-sm">
          <li>✅ Next.js 15 + React 19 + Tailwind v4</li>
          <li>✅ Tema editorial cálido + modo oscuro</li>
          <li>✅ Supabase Auth con Google (PKCE)</li>
          <li>✅ Tabla profiles + trigger handle_new_user()</li>
        </ul>
        <div className="mt-6">
          {user ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-ui text-sm">
                Sesión iniciada como <strong>{user.email}</strong>
              </span>
              <Link
                href="/admin"
                className="rounded-full bg-olive px-5 py-2 font-ui text-sm text-white hover:opacity-90"
              >
                Ir al panel
              </Link>
            </div>
          ) : (
            <Link
              href="/auth/signin"
              className="inline-block rounded-full bg-olive px-5 py-2 font-ui text-sm text-white hover:opacity-90"
            >
              Entrar con Google
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
