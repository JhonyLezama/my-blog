import { createBrowserClient } from "@supabase/ssr";

/**
 * Cliente Supabase para componentes del navegador ('use client').
 * Las variables NEXT_PUBLIC_* se inyectan en el bundle (son públicas por diseño).
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
