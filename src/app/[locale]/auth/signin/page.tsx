import { Suspense } from "react";
import { shouldUseGoogleAuth } from "@/lib/auth-urls";
import { SignInForm } from "@/components/auth/signin-form";

export const dynamic = "force-dynamic";

export default function SignInPage() {
  const useGoogleAuth = shouldUseGoogleAuth();

  return (
    <Suspense fallback={<div className="py-10 text-center font-ui text-muted">Cargando…</div>}>
      <SignInForm useGoogleAuth={useGoogleAuth} />
    </Suspense>
  );
}
