import { randomUUID, createHash } from "node:crypto";
import { NextResponse } from "next/server";
import sharp from "sharp";
import { createClient } from "@/lib/supabase/server";
import { processImage } from "@/lib/image-pipeline";
import { VARIANTS, mediaBasePath, objectPath, buildVariantMap, publicUrl } from "@/lib/media";

export const runtime = "nodejs";

const MAX_INPUT_BYTES = 20 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return error("No autenticado", 401);

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.role !== "admin") return error("No autorizado", 403);

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) return error("Falta el archivo", 400);
  if (!ACCEPTED_TYPES.includes(file.type)) return error("Formato no soportado", 415);
  if (file.size > MAX_INPUT_BYTES) return error("La imagen supera 20 MB", 413);

  const input = Buffer.from(await file.arrayBuffer());
  let processed: Awaited<ReturnType<typeof processImage>>;
  try {
    processed = await processImage(input);
  } catch {
    return error("El archivo no es una imagen válida", 400);
  }

  const uuid = randomUUID();
  const base = mediaBasePath(new Date(), uuid);
  const parent = base.split("/").slice(0, -1).join("/");
  const variants = buildVariantMap(uuid);
  const uploaded: string[] = [];

  for (const name of VARIANTS) {
    const path = `${parent}/${variants[name]}`;
    const { error: uploadError } = await supabase.storage
      .from("media")
      .upload(path, processed.variants[name], {
        contentType: "image/webp",
        upsert: false,
      });
    if (uploadError) {
      if (uploaded.length) await supabase.storage.from("media").remove(uploaded);
      return error("No se pudo guardar la imagen en Storage", 502);
    }
    uploaded.push(path);
  }

  const meta = await sharp(processed.original).metadata();
  const altText = typeof formData.get("alt") === "string" ? String(formData.get("alt")) : null;

  const { error: dbError } = await supabase.from("media").insert({
    owner_id: user.id,
    bucket: "media",
    path: base,
    alt_text: altText,
    mime_type: "image/webp",
    width: meta.width ?? null,
    height: meta.height ?? null,
    size_bytes: processed.original.length,
    variants,
    hash: createHash("sha256").update(input).digest("hex"),
  });

  if (dbError) {
    await supabase.storage.from("media").remove(uploaded);
    return error("No se pudo registrar la imagen", 502);
  }

  return NextResponse.json({
    path: base,
    variants,
    url: publicUrl(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      objectPath(base, "original")
    ),
  });
}
