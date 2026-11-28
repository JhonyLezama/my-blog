"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { buildOAuthRedirectTo } from "@/lib/auth-urls";
import { isLocale, defaultLocale } from "@/lib/i18n";
import { Suspense } from "react";

function SignInContent() {
  const searchParams = useSearchParams();
  const next = searchParams.get("next");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const err = searchParams.get("error");
    if (err) setError(err);
  }, [searchParams]);

  async function signInWithGoogle() {
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const origin = window.location.origin;
    const rawLocale = window.location.pathname.split("/")[1];
    const locale = isLocale(rawLocale) ? rawLocale : defaultLocale;
    const redirectTo = buildOAuthRedirectTo(origin, locale, next);

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });

    if (error) {
      setError(error.message);
      setLoading(false);
    }
    // Si no hay error, el navegador se redirige a Google.
  }

  return (
    <div className="mx-auto max-w-md space-y-6 py-10 text-center">
      <h1 className="font-display text-4xl">Entrar en Aliento</h1>
      <p className="font-ui text-sm text-muted">
        Necesitas una cuenta de Google para comentar y participar.
      </p>

      <button
        onClick={signInWithGoogle}
        disabled={loading}
        className="inline-flex w-full items-center justify-center gap-3 rounded-full border border-line bg-surface px-6 py-3 font-ui font-medium transition-colors hover:bg-olive/10 disabled:opacity-60"
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </svg>
        {loading ? "Conectando…" : "Continuar con Google"}
      </button>

      {error && (
        <p className="font-ui text-sm text-terracotta" role="alert">
          No se pudo iniciar sesión: {error}
        </p>
      )}
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="py-10 text-center font-ui text-muted">Cargando…</div>}>
      <SignInContent />
    </Suspense>
  );
}
