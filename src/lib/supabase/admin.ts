import { createClient } from "@supabase/supabase-js";

/**
 * Cliente Supabase con service_role para operaciones de servidor que no deben
 * estar expuestas a la anon key pública (p. ej. el alta de newsletter, cuyo RPC
 * devuelve tokens de confirmación y baja).
 */
export async function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase service role no configurado");

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
