// Shared texture asset encoder: renders manifest specs and writes WebP files.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

async function writeTexture(file, pixels, width, height, quality) {
  const { data, info } = await sharp(Buffer.from(pixels), {
    raw: { width, height, channels: 3 }
  })
    .webp({ quality, effort: 5, smartSubsample: true })
    .toBuffer({ resolveWithObject: true });
  await writeFile(file, data);
  return info.size;
}

export async function generateTextures({ textures, render, publicDir, label = "textures" }) {
  await mkdir(publicDir, { recursive: true });

  const start = Date.now();
  for (const spec of textures) {
    const pixels = render(spec);
    const file = path.join(publicDir, spec.fileName);
    const size = await writeTexture(file, pixels, spec.recipe.width, spec.recipe.height, spec.quality);
    console.log(`${spec.fileName} ${spec.recipe.width}x${spec.recipe.height} ${(size / 1024).toFixed(1)} KB`);
  }
  console.log(`Generated ${label} textures in ${((Date.now() - start) / 1000).toFixed(1)}s`);
}
