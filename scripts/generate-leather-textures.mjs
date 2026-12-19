// Encodes the leather manifest into WebP files in `public/`. Run with
// `pnpm generate:leather` after changing the manifest or renderer.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { LEATHER_TEXTURES } from "../src/lib/craft/textures/leather.ts";
import { renderLeatherTexture } from "../src/lib/craft/textures/leather-render.ts";

async function writeTexture(file, pixels, width, height, quality) {
  const { data, info } = await sharp(Buffer.from(pixels), {
    raw: { width, height, channels: 3 }
  })
    .webp({ quality, effort: 5, smartSubsample: true })
    .toBuffer({ resolveWithObject: true });
  await writeFile(file, data);
  return info.size;
}

async function main() {
  const publicDir = path.resolve(import.meta.dirname, "..", "public");
  await mkdir(publicDir, { recursive: true });

  const start = Date.now();
  for (const spec of LEATHER_TEXTURES) {
    const pixels = renderLeatherTexture(spec);
    const file = path.join(publicDir, spec.fileName);
    const size = await writeTexture(file, pixels, spec.recipe.width, spec.recipe.height, spec.quality);
    console.log(`${spec.fileName} ${spec.recipe.width}x${spec.recipe.height} ${(size / 1024).toFixed(1)} KB`);
  }
  console.log(`Generated leather textures in ${((Date.now() - start) / 1000).toFixed(1)}s`);
}

await main();
