"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { buildOAuthRedirectTo, normalizeNext } from "@/lib/auth-urls";
import { isLocale, defaultLocale } from "@/lib/i18n";
import { Breadcrumbs } from "@/components/breadcrumbs";

interface SignInFormProps {
  useGoogleAuth: boolean;
}

export function SignInForm({ useGoogleAuth }: SignInFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tNav = useTranslations("nav");
  const tBreadcrumbs = useTranslations("breadcrumbs");
  const next = searchParams.get("next");

  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Estado para login local sin Google (correo y contraseña)
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    const err = searchParams.get("error");
    if (err) setError(err);
  }, [searchParams]);

  function getCurrentLocale() {
    const rawLocale = window.location.pathname.split("/")[1];
    return isLocale(rawLocale) ? rawLocale : defaultLocale;
  }

  async function signInWithGoogle() {
    setLoading(true);
    setError(null);
    setInfo(null);

    const supabase = createClient();
    const origin = window.location.origin;
    const locale = getCurrentLocale();
    const redirectTo = buildOAuthRedirectTo(origin, locale, next);

    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });

    if (oauthError) {
      setError(oauthError.message);
      setLoading(false);
    }
  }

  async function handleLocalEmailAuth(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);

    const supabase = createClient();
    const locale = getCurrentLocale();
    const target = normalizeNext(next, locale);

    if (mode === "signin") {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError(signInError.message);
        setLoading(false);
        return;
      }

      router.push(target);
      router.refresh();
      return;
    }

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });

    if (signUpError) {
      setError(signUpError.message);
      setLoading(false);
      return;
    }

    if (data.session) {
      router.push(target);
      router.refresh();
      return;
    }

    setLoading(false);
    setInfo(
      "Cuenta creada. Si tu proyecto exige confirmación por correo, confírmala o desactiva 'Confirm email' en Supabase Auth para pruebas locales."
    );
  }

  if (useGoogleAuth) {
    return (
      <div className="mx-auto max-w-md space-y-6 py-10 text-center">
        <Breadcrumbs
          ariaLabel={tBreadcrumbs("label")}
          items={[
            { label: tNav("home"), href: "/" },
            { label: tNav("signIn") },
          ]}
          className="flex justify-center"
        />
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

  return (
    <div className="mx-auto max-w-md space-y-6 py-10">
      <Breadcrumbs
        ariaLabel={tBreadcrumbs("label")}
        items={[
          { label: tNav("home"), href: "/" },
          { label: tNav("signIn") },
        ]}
      />
      <div className="space-y-2 text-center">
        <p className="font-ui text-xs uppercase tracking-widest text-terracotta">
          Entorno local
        </p>
        <h1 className="font-display text-4xl">Entrar en Aliento</h1>
        <p className="font-ui text-sm text-muted">
          En local se usa correo y contraseña en lugar de Google OAuth.
        </p>
      </div>

      <form
        onSubmit={handleLocalEmailAuth}
        className="space-y-4 rounded-2xl border border-line bg-surface p-6"
      >
        <label className="block space-y-1">
          <span className="font-ui text-xs uppercase tracking-widest text-muted">
            Correo
          </span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@tudominio.com"
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 font-ui text-sm outline-none focus:border-olive"
          />
        </label>

        <label className="block space-y-1">
          <span className="font-ui text-xs uppercase tracking-widest text-muted">
            Contraseña
          </span>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 font-ui text-sm outline-none focus:border-olive"
          />
        </label>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-full bg-olive px-6 py-2.5 font-ui text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {loading
            ? "Conectando…"
            : mode === "signin"
              ? "Iniciar sesión"
              : "Crear cuenta local"}
        </button>

        <div className="text-center">
          <button
            type="button"
            onClick={() => {
              setMode((prev) => (prev === "signin" ? "signup" : "signin"));
              setError(null);
              setInfo(null);
            }}
            className="font-ui text-xs text-muted underline hover:text-ink"
          >
            {mode === "signin"
              ? "¿No tienes cuenta con contraseña? Crear una en local"
              : "Ya tengo cuenta, volver a iniciar sesión"}
          </button>
        </div>
      </form>

      {info && (
        <p className="text-center font-ui text-sm text-olive" role="status">
          {info}
        </p>
      )}

      {error && (
        <p className="text-center font-ui text-sm text-terracotta" role="alert">
          No se pudo iniciar sesión: {error}
        </p>
      )}
    </div>
  );
}
