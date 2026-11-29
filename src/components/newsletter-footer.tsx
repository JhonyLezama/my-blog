"use client";

import { createElement } from "react";
import { usePathname } from "next/navigation";
import type { Locale } from "../lib/i18n";
import { NewsletterFormSection } from "./newsletter-form-section";

/**
 * La portada ya muestra el formulario en su contenido; repetirlo en el footer
 * deja dos alta iguales en la misma pantalla.
 */
export function NewsletterFooter({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  if (pathname === `/${locale}` || pathname === `/${locale}/`) return null;

  return createElement(NewsletterFormSection, { locale, source: "footer" });
}
