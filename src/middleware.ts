import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { routing } from "@/i18n/routing";
import { updateSession } from "@/lib/supabase/middleware";

const intlMiddleware = createMiddleware(routing);

export async function middleware(request: NextRequest) {
  // 1. Supabase: refresca sesión / protege /{locale}/admin.
  const authResponse = await updateSession(request);

  // Si hubo redirección de auth, la respetamos (next-intl ya no debe tocarla).
  const redirectTo = authResponse.headers.get("location");
  if (authResponse.status >= 300 && authResponse.status < 400 && redirectTo) {
    return authResponse;
  }

  // 2. next-intl: resuelve el prefijo de idioma.
  const intlResponse = intlMiddleware(request);

  // 3. Copiamos las cookies refrescadas por Supabase a la respuesta final.
  authResponse.cookies.getAll().forEach((cookie) => {
    intlResponse.cookies.set(cookie);
  });

  return intlResponse;
}

export const config = {
  matcher: [
    "/((?!api|sitemap.xml|robots.txt|rss.xml|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
