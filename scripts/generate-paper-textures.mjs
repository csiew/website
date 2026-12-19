// Encodes the paper manifest into WebP files in `public/`. Run with
// `pnpm generate:paper` after changing the manifest or renderer.
import path from "node:path";
import { PAPER_TEXTURES } from "../src/lib/craft/textures/paper.ts";
import { renderPaperTexture } from "../src/lib/craft/textures/paper-render.ts";
import { generateTextures } from "./lib/generate-textures.mjs";

await generateTextures({
  textures: PAPER_TEXTURES,
  render: renderPaperTexture,
  publicDir: path.resolve(import.meta.dirname, "..", "public"),
  label: "paper"
});
