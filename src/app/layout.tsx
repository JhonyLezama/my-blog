import type { ReactNode } from "react";

/**
 * Layout raíz. El <html> conviene que lo controle next-intl en [locale]/layout.tsx
 * para poder poner el atributo lang correcto.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
