"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Locale } from "@/lib/i18n";

export type LocaleAlternatesMap = Partial<Record<Locale, string>>;

interface LocaleAlternatesContextValue {
  alternates: LocaleAlternatesMap | null;
  setAlternates: (next: LocaleAlternatesMap | null) => void;
}

const LocaleAlternatesContext = createContext<LocaleAlternatesContextValue>({
  alternates: null,
  setAlternates: () => {},
});

export function LocaleAlternatesProvider({ children }: { children: ReactNode }) {
  const [alternates, setAlternates] = useState<LocaleAlternatesMap | null>(null);

  return (
    <LocaleAlternatesContext.Provider value={{ alternates, setAlternates }}>
      {children}
    </LocaleAlternatesContext.Provider>
  );
}

export function useLocaleAlternates(): LocaleAlternatesMap | null {
  return useContext(LocaleAlternatesContext).alternates;
}

/** Registra rutas alternas por idioma para la página actual (p. ej. slugs traducidos). */
export function SetLocaleAlternates({
  alternates,
}: {
  alternates: LocaleAlternatesMap;
}) {
  const { setAlternates } = useContext(LocaleAlternatesContext);
  const serialized = JSON.stringify(alternates);

  useEffect(() => {
    setAlternates(alternates);
    return () => setAlternates(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serialized, setAlternates]);

  return null;
}
