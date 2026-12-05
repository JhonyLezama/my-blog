import { NextResponse } from "next/server";
import {
  capDurationSeconds,
  parseGeoHeaders,
  parseTrackPayload,
} from "@/lib/analytics";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return error("Payload inválido", 400);
  }

  const parsed = parseTrackPayload(body);
  if (!parsed.success) return error("Payload inválido", 400);

  const data = parsed.data;

  try {
    const admin = await createAdminClient();

    if (data.kind === "start") {
      const geo = parseGeoHeaders(request.headers);
      const { error: dbError } = await admin.from("page_views").insert({
        id: data.id,
        post_id: data.postId,
        post_slug: data.postSlug,
        locale: data.locale,
        path: data.path,
        started_at: data.startedAt,
        duration_seconds: 0,
        country: geo.country,
        region: geo.region,
        city: geo.city,
        lat: data.lat ?? null,
        lng: data.lng ?? null,
        location_source:
          data.lat != null && data.lng != null ? "browser" : "ip",
      });

      if (dbError) {
        console.error("[analytics] No se pudo registrar el inicio de vista", dbError);
        return error("No se pudo registrar la vista", 500);
      }
    } else {
      const { error: dbError } = await admin
        .from("page_views")
        .update({ duration_seconds: capDurationSeconds(data.durationSeconds) })
        .eq("id", data.id);

      if (dbError) {
        console.error("[analytics] No se pudo actualizar la duración de vista", dbError);
        return error("No se pudo registrar la vista", 500);
      }
    }
  } catch (err) {
    console.error("[analytics] Error inesperado registrando la vista", err);
    return error("No se pudo registrar la vista", 500);
  }

  return new Response(null, { status: 204 });
}
