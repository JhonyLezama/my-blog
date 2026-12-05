import type { Locale } from "@/lib/i18n";

const DEFAULT_DEEPL_URL = "https://api-free.deepl.com/v2/translate";
const MAX_ITEMS_PER_BATCH = 40;
const MAX_BYTES_PER_BATCH = 80_000;

export interface DeepLConfig {
  apiKey: string;
  apiUrl: string;
}

export interface TranslateBatchOptions {
  sourceLocale: Locale;
  targetLocale: Locale;
  tagHandling?: "html";
  ignoreTags?: string[];
  config?: DeepLConfig;
  fetchFn?: typeof fetch;
}

/** Normaliza la URL base o completa de DeepL hacia `/v2/translate`. */
export function resolveDeepLApiUrl(rawUrl?: string): string {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return DEFAULT_DEEPL_URL;

  const clean = trimmed.replace(/\/+$/, "");
  if (clean.endsWith("/v2/translate")) return clean;
  if (clean.endsWith("/v2")) return `${clean}/translate`;
  return `${clean}/v2/translate`;
}

/** Lee credenciales de DeepL desde las variables de entorno del servidor. */
export function getDeepLConfig(): DeepLConfig {
  const apiKey = process.env.DEEPL_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "Falta configurar DEEPL_API_KEY en las variables de entorno."
    );
  }
  return {
    apiKey,
    apiUrl: resolveDeepLApiUrl(process.env.DEEPL_API_URL),
  };
}

function toDeepLSourceLang(locale: Locale): "ES" | "EN" {
  return locale === "es" ? "ES" : "EN";
}

function toDeepLTargetLang(locale: Locale): "ES" | "EN-US" {
  return locale === "es" ? "ES" : "EN-US";
}

function chunkNonEmptyEntries(
  items: Array<{ index: number; text: string }>
): Array<Array<{ index: number; text: string }>> {
  const batches: Array<Array<{ index: number; text: string }>> = [];
  let current: Array<{ index: number; text: string }> = [];
  let currentBytes = 0;

  for (const item of items) {
    const itemBytes = Buffer.byteLength(item.text, "utf8");
    const exceedsCount = current.length >= MAX_ITEMS_PER_BATCH;
    const exceedsBytes =
      current.length > 0 && currentBytes + itemBytes > MAX_BYTES_PER_BATCH;

    if (exceedsCount || exceedsBytes) {
      batches.push(current);
      current = [];
      currentBytes = 0;
    }

    current.push(item);
    currentBytes += itemBytes;
  }

  if (current.length > 0) {
    batches.push(current);
  }

  return batches;
}

function mapDeepLError(status: number, detail: string): Error {
  if (status === 401 || status === 403) {
    return new Error("La clave DEEPL_API_KEY no es válida o no tiene permisos.");
  }
  if (status === 456) {
    return new Error(
      "Se alcanzó el límite mensual de caracteres de tu cuenta de DeepL."
    );
  }
  if (status === 429) {
    return new Error(
      "DeepL está recibiendo demasiadas solicitudes. Intenta de nuevo en unos segundos."
    );
  }
  return new Error(
    detail
      ? `Error de DeepL (${status}): ${detail}`
      : `Error al comunicarse con DeepL (${status}).`
  );
}

/**
 * Traduce un arreglo de cadenas conservando posiciones y omitiendo vacíos.
 * Divide automáticamente en lotes seguros para respetar los límites de la API.
 */
export async function translateWithDeepL(
  texts: string[],
  options: TranslateBatchOptions
): Promise<string[]> {
  if (texts.length === 0) return [];
  if (options.sourceLocale === options.targetLocale) return [...texts];

  const nonEmpty: Array<{ index: number; text: string }> = [];
  for (let i = 0; i < texts.length; i += 1) {
    if (texts[i].trim().length > 0) {
      nonEmpty.push({ index: i, text: texts[i] });
    }
  }

  if (nonEmpty.length === 0) return [...texts];

  const config = options.config ?? getDeepLConfig();
  const fetchFn = options.fetchFn ?? fetch;
  const output = [...texts];

  const batches = chunkNonEmptyEntries(nonEmpty);
  for (const batch of batches) {
    const body: Record<string, unknown> = {
      text: batch.map((item) => item.text),
      source_lang: toDeepLSourceLang(options.sourceLocale),
      target_lang: toDeepLTargetLang(options.targetLocale),
      preserve_formatting: true,
    };

    if (options.tagHandling === "html") {
      body.tag_handling = "html";
      if (options.ignoreTags && options.ignoreTags.length > 0) {
        body.ignore_tags = options.ignoreTags;
      }
    }

    const requestInit: RequestInit = {
      method: "POST",
      headers: {
        Authorization: `DeepL-Auth-Key ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    };

    let response = await fetchFn(config.apiUrl, requestInit);
    if (response.status === 429) {
      await new Promise((resolve) => setTimeout(resolve, 750));
      response = await fetchFn(config.apiUrl, requestInit);
    }

    if (!response.ok) {
      const errorPayload = (await response.json().catch(() => ({}))) as {
        message?: string;
      };
      throw mapDeepLError(response.status, errorPayload.message ?? "");
    }

    const payload = (await response.json()) as {
      translations?: Array<{ text: string }>;
    };
    const translated = payload.translations ?? [];
    if (translated.length !== batch.length) {
      throw new Error("Respuesta incompleta de DeepL al traducir el lote.");
    }

    for (let i = 0; i < batch.length; i += 1) {
      output[batch[i].index] = translated[i]?.text ?? batch[i].text;
    }
  }

  return output;
}
