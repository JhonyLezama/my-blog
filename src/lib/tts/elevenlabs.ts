const DEFAULT_MODEL_ID = "eleven_multilingual_v2";
const MAX_CHARS_PER_REQUEST = 3500;

export function htmlToNarrationText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h1|h2|h3|h4|h5|h6|blockquote|tr)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\r/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function chunkText(text: string, maxChars = MAX_CHARS_PER_REQUEST): string[] {
  const normalized = text.trim();
  if (!normalized) return [];
  if (normalized.length <= maxChars) return [normalized];

  const paragraphs = normalized.split(/\n\n+/);
  const chunks: string[] = [];
  let current = "";

  const pushCurrent = () => {
    const value = current.trim();
    if (value) chunks.push(value);
    current = "";
  };

  for (const paragraph of paragraphs) {
    const para = paragraph.trim();
    if (!para) continue;

    if (para.length > maxChars) {
      pushCurrent();
      const sentences = para.split(/(?<=[.!?…])\s+/);
      for (const sentence of sentences) {
        const s = sentence.trim();
        if (!s) continue;
        if (s.length > maxChars) {
          pushCurrent();
          for (let i = 0; i < s.length; i += maxChars) {
            chunks.push(s.slice(i, i + maxChars).trim());
          }
          continue;
        }
        if ((current + " " + s).trim().length > maxChars) pushCurrent();
        current = (current ? `${current} ${s}` : s).trim();
      }
      pushCurrent();
      continue;
    }

    if ((current + "\n\n" + para).trim().length > maxChars) {
      pushCurrent();
    }
    current = (current ? `${current}\n\n${para}` : para).trim();
  }

  pushCurrent();
  return chunks;
}

interface GenerateSpeechOptions {
  text: string;
  voiceId?: string;
  modelId?: string;
  apiKey?: string;
}

export async function generateSpeechMp3({
  text,
  voiceId = process.env.ELEVENLABS_VOICE_ID,
  modelId = process.env.ELEVENLABS_MODEL_ID || DEFAULT_MODEL_ID,
  apiKey = process.env.ELEVENLABS_API_KEY,
}: GenerateSpeechOptions): Promise<Buffer> {
  if (!apiKey) {
    throw new Error("Falta ELEVENLABS_API_KEY en el entorno del servidor.");
  }
  if (!voiceId) {
    throw new Error("Falta ELEVENLABS_VOICE_ID en el entorno del servidor.");
  }

  const chunks = chunkText(text);
  if (chunks.length === 0) {
    throw new Error("No hay texto para generar el audio.");
  }

  const parts: Buffer[] = [];
  for (const chunk of chunks) {
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: chunk,
          model_id: modelId,
        }),
      }
    );

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      let message = `Error de ElevenLabs (${response.status}).`;
      try {
        const parsed = JSON.parse(detail) as { detail?: { message?: string } | string };
        if (typeof parsed.detail === "string") message = parsed.detail;
        else if (parsed.detail?.message) message = parsed.detail.message;
      } catch {
        if (detail) message = detail.slice(0, 300);
      }
      throw new Error(message);
    }

    const arrayBuffer = await response.arrayBuffer();
    parts.push(Buffer.from(arrayBuffer));
  }

  return Buffer.concat(parts);
}
