import { describe, it, expect } from "vitest";
import sharp from "sharp";
import { processImage } from "./image-pipeline";

const MAX_BYTES = 1_200_000;

async function noisyInput(): Promise<Buffer> {
  const width = 1200;
  const height = 900;
  const channels = 3;
  const raw = Buffer.alloc(width * height * channels);
  for (let i = 0; i < raw.length; i += 1) {
    raw[i] = Math.floor(Math.random() * 256);
  }
  return sharp(raw, { raw: { width, height, channels } })
    .jpeg({ quality: 95 })
    .toBuffer();
}

describe("processImage", () => {
  it("genera las cinco variantes en WebP y por debajo de 1,2 MB", async () => {
    const result = await processImage(await noisyInput());

    expect(Object.keys(result.variants).sort()).toEqual(
      ["1600", "400", "800", "og", "original"].sort()
    );

    for (const [name, buffer] of Object.entries(result.variants)) {
      const meta = await sharp(buffer).metadata();
      expect(meta.format, name).toBe("webp");
      expect(buffer.length, name).toBeLessThanOrEqual(MAX_BYTES);
    }
  }, 30000);

  it("respeta el ancho de las variantes y el tamaño OG", async () => {
    const result = await processImage(await noisyInput());
    const small = await sharp(result.variants["400"]).metadata();
    const og = await sharp(result.variants.og).metadata();

    expect(small.width).toBeLessThanOrEqual(400);
    expect(og.width).toBe(1200);
    expect(og.height).toBe(630);
  }, 30000);

  it("rechaza un buffer que no es una imagen", async () => {
    await expect(processImage(Buffer.from("no soy una imagen"))).rejects.toThrow();
  });
});
