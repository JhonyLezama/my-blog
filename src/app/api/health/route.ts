import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Health check para UptimeRobot.
 * Verifica que la app responde y que Supabase es accesible
 * sin depender de permisos de tablas específicas.
 */
export async function GET() {
  const timestamp = new Date().toISOString();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json(
      { status: "degraded", supabase: "not-configured", timestamp },
      { status: 503 }
    );
  }

  try {
    // GET /auth/v1/health es público y responde 200 mientras Auth esté activo.
    // Es suficiente para detectar si Supabase está caído o pausado.
    const res = await fetch(`${supabaseUrl}/auth/v1/health`, {
      headers: { apikey: supabaseKey },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        { status: "degraded", supabase: `http-${res.status}`, timestamp },
        { status: 503 }
      );
    }

    return NextResponse.json({ status: "ok", supabase: "ok", timestamp });
  } catch (err) {
    return NextResponse.json(
      {
        status: "degraded",
        supabase: "unreachable",
        timestamp,
        detail: err instanceof Error ? err.message : "unknown error",
      },
      { status: 503 }
    );
  }
}
