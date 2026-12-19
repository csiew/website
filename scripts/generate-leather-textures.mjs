// Encodes the leather manifest into WebP files in `public/`. Run with
// `pnpm generate:leather` after changing the manifest or renderer.
import path from "node:path";
import { LEATHER_TEXTURES } from "../src/lib/craft/textures/leather.ts";
import { renderLeatherTexture } from "../src/lib/craft/textures/leather-render.ts";
import { generateTextures } from "./lib/generate-textures.mjs";

await generateTextures({
  textures: LEATHER_TEXTURES,
  render: renderLeatherTexture,
  publicDir: path.resolve(import.meta.dirname, "..", "public"),
  label: "leather"
});
