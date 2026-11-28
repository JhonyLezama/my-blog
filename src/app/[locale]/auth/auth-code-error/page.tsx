import { Link } from "@/i18n/navigation";

export default function AuthCodeErrorPage() {
  return (
    <div className="mx-auto max-w-lg space-y-4 py-16 text-center">
      <h1 className="font-display text-4xl">No se pudo completar el acceso</h1>
      <p className="font-ui text-sm text-muted">
        El enlace de acceso con Google ha caducado o ya se ha usado. Inténtalo de nuevo.
      </p>
      <Link
        href="/auth/signin"
        className="inline-block rounded-full bg-olive px-5 py-2 font-ui text-sm text-white hover:opacity-90"
      >
        Volver a intentar
      </Link>
    </div>
  );
}
