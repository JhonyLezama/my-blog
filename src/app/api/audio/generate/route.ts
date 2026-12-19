import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { audioObjectPath } from "@/lib/media";
import { generateSpeechMp3, htmlToNarrationText } from "@/lib/tts/elevenlabs";

export const runtime = "nodejs";
export const maxDuration = 120;

function error(message: string, status: number) {
  return NextResponse.json({ ok: false, error: message }, { status });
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return error("Solicitud inválida.", 400);
  }

  const postId =
    body && typeof body === "object" && typeof (body as { postId?: unknown }).postId === "string"
      ? (body as { postId: string }).postId
      : "";
  const locale =
    body && typeof body === "object" && typeof (body as { locale?: unknown }).locale === "string"
      ? (body as { locale: string }).locale
      : "";

  if (!postId) return error("Falta el id del artículo.", 400);
  if (locale !== "es" && locale !== "en") return error("Idioma inválido.", 400);

  const { data: translation, error: fetchError } = await supabase
    .from("post_translations")
    .select("title, content_html, slug")
    .eq("post_id", postId)
    .eq("locale", locale)
    .maybeSingle();

  if (fetchError) return error(fetchError.message, 500);
  if (!translation) {
    return error("No existe contenido en este idioma. Guarda el artículo primero.", 404);
  }

  const title = typeof translation.title === "string" ? translation.title.trim() : "";
  const contentHtml =
    typeof translation.content_html === "string" ? translation.content_html : "";
  const narration = htmlToNarrationText(contentHtml);

  if (!narration || narration.length < 20) {
    return error("El contenido del artículo es muy corto para generar audio.", 400);
  }

  // Prefijar el título para que el audio empiece con contexto.
  const textForSpeech = title ? `${title}.\n\n${narration}` : narration;

  let audioBuffer: Buffer;
  try {
    audioBuffer = await generateSpeechMp3({ text: textForSpeech });
  } catch (err) {
    const message = err instanceof Error ? err.message : "No se pudo generar el audio.";
    return error(message, 502);
  }

  const path = audioObjectPath(new Date(), randomUUID(), "mp3");
  const { error: uploadError } = await supabase.storage.from("media").upload(path, audioBuffer, {
    contentType: "audio/mpeg",
    upsert: false,
  });

  if (uploadError) {
    return error(uploadError.message || "No se pudo guardar el audio.", 502);
  }

  const { data: publicData } = supabase.storage.from("media").getPublicUrl(path);
  const audioPath = publicData.publicUrl;
  const audioTitle = title || null;

  const { error: updateError } = await supabase
    .from("post_translations")
    .update({ audio_path: audioPath, audio_title: audioTitle })
    .eq("post_id", postId)
    .eq("locale", locale);

  if (updateError) {
    return error(updateError.message, 500);
  }

  const slug = typeof translation.slug === "string" ? translation.slug : null;
  revalidatePath(`/${locale}`);
  if (slug) revalidatePath(`/${locale}/blog/${slug}`);
  revalidatePath("/sitemap.xml");

  return NextResponse.json({ ok: true, audioPath, audioTitle });
}
