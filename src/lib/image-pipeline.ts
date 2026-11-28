import sharp, { type Sharp } from "sharp";
import type { VariantName } from "./media";

const MAX_BYTES = 1_200_000;
const MIN_QUALITY = 30;

/** Codifica a WebP bajando calidad hasta cumplir el límite de tamaño. */
async function toWebP(image: Sharp): Promise<Buffer> {
  let quality = 82;
  let output = await image.clone().webp({ quality }).toBuffer();

  while (output.length > MAX_BYTES && quality > MIN_QUALITY) {
    quality -= 10;
    output = await image.clone().webp({ quality }).toBuffer();
  }

  return output;
}

/**
 * Genera el original y las variantes 400/800/1600/OG a partir de un buffer.
 * Lanza si el buffer no es una imagen válida.
 */
export async function processImage(input: Buffer): Promise<{
  original: Buffer;
  variants: Record<VariantName, Buffer>;
}> {
  const source = sharp(input, { failOn: "error" });
  await source.metadata();

  const original = await toWebP(source);
  const resizeTo = (width: number, height: number, fit: "inside" | "cover") =>
    toWebP(
      source.clone().resize(width, height, {
        fit,
        withoutEnlargement: fit === "inside",
        position: "attention",
      })
    );

  const [small, medium, large, og] = await Promise.all([
    resizeTo(400, 400, "inside"),
    resizeTo(800, 800, "inside"),
    resizeTo(1600, 1600, "inside"),
    resizeTo(1200, 630, "cover"),
  ]);

  const variants: Record<VariantName, Buffer> = {
    original,
    "400": small,
    "800": medium,
    "1600": large,
    og,
  };

  return { original, variants };
}
