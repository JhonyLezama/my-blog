"use client";

import { usePathname } from "next/navigation";
import type { Locale } from "../lib/i18n";
import { NewsletterFormSection } from "./newsletter-form-section";

/**
 * La portada ya muestra el formulario en su contenido; repetirlo en el footer
 * deja dos altas iguales en la misma pantalla.
 * En el panel de administración (/admin) y autenticación (/auth) no debe mostrarse
 * ya que son interfaces de gestión interna y operativas.
 */
export function NewsletterFooter({ locale }: { locale: Locale }) {
  const pathname = usePathname();

  if (
    !pathname ||
    pathname === `/${locale}` ||
    pathname === `/${locale}/` ||
    pathname === "/" ||
    pathname.startsWith(`/${locale}/admin`) ||
    pathname.startsWith("/admin") ||
    pathname.startsWith(`/${locale}/auth`) ||
    pathname.startsWith("/auth")
  ) {
    return null;
  }

  return (
    <div className="mx-auto max-w-5xl px-5 pb-8">
      <NewsletterFormSection locale={locale} source="footer" />
    </div>
  );
}
