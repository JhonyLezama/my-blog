import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ensureDailyVerseForDate } from "@/lib/verse-sync";

export const dynamic = "force-dynamic";

function isAuthorizedCron(request: Request): { ok: true } | { ok: false; status: number; error: string } {
  const expectedSecret = process.env.CRON_SECRET?.trim();
  if (!expectedSecret) {
    if (process.env.NODE_ENV === "production") {
      return { ok: false, status: 503, error: "CRON_SECRET no configurada" };
    }
    return { ok: true };
  }

  const authHeader = request.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;
  const headerToken = request.headers.get("x-cron-secret")?.trim() ?? null;

  if (bearerToken === expectedSecret || headerToken === expectedSecret) {
    return { ok: true };
  }

  return { ok: false, status: 401, error: "No autorizado" };
}

async function handleCron(request: Request) {
  const auth = isAuthorizedCron(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  try {
    const url = new URL(request.url);
    const dateParam = url.searchParams.get("date") ?? undefined;
    const forceParam = url.searchParams.get("force") === "true";

    const supabase = await createAdminClient();
    const result = await ensureDailyVerseForDate({
      supabase,
      date: dateParam,
      force: forceParam,
    });

    if (result.status === "synced") {
      revalidatePath("/", "layout");
    }

    return NextResponse.json({ ok: true, ...result });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Error ejecutando cron diario",
      },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return handleCron(request);
}

export async function POST(request: Request) {
  return handleCron(request);
}
