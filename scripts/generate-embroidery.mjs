// Digitises the contact-card logos and labels into per-element machine
// embroidery and writes the stitch paths used by ContactIcon.astro and
// StitchedLabel.astro. Run with `pnpm generate:embroidery`.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import {
  CONTACT_ICON_ARTWORKS,
  CONTACT_LABEL_ARTWORKS,
  MIRANDA_SANS_FONT_PATH
} from "../src/lib/craft/embroidery/artwork.ts";
import { digitizeEmbroidery } from "../src/lib/craft/embroidery/digitize.ts";
import { embroideryMaskSvg } from "../src/lib/craft/embroidery/mask.ts";
import { THREAD_UNDERLAY } from "../src/lib/craft/embroidery/palette.ts";
import {
  EMBROIDERY_SILHOUETTE,
  embroideryLayerSpec
} from "../src/lib/craft/embroidery/render.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUTPUT = "src/lib/embroidery-stitches.ts";
const FONT_BASE64 = readFileSync(path.join(ROOT, MIRANDA_SANS_FONT_PATH)).toString("base64");

async function loadMask(svg, width, height, scale) {
  const { data, info } = await sharp(Buffer.from(svg))
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.width !== width || info.height !== height) {
    throw new Error(`Unexpected mask size ${info.width}x${info.height}, expected ${width}x${height}`);
  }
  const inside = new Uint8Array(width * height);
  for (let i = 0; i < inside.length; i++) {
    inside[i] = data[i] < 128 ? 1 : 0;
  }
  return { width, height, inside, scale };
}

function countStitches(tones) {
  return tones.reduce((sum, tone) => sum + (tone.d.match(/M/g)?.length ?? 0), 0);
}

function countPathChars(tones) {
  return tones.map((tone) => tone.d.length).reduce((a, b) => a + b, 0);
}

async function digitizeCollection(artworks, logSuffix) {
  const data = {};
  for (const [name, artwork] of Object.entries(artworks)) {
    const { svg, width, height } = embroideryMaskSvg(artwork, { fontBase64: FONT_BASE64 });
    const mask = await loadMask(svg, width, height, artwork.view.scale);
    const result = digitizeEmbroidery(artwork, mask);
    data[name] = { width: result.width, tones: result.tones };
    console.log(
      `${name}${logSuffix}: ${countStitches(result.tones)} stitches, ${countPathChars(result.tones)} path chars`
    );
  }
  return data;
}

function previewUnderlay(item) {
  const { artwork, data } = item;
  const { silhouette } = artwork;
  if (silhouette.kind === "fill") {
    return `<path d="${silhouette.d}" fill="${THREAD_UNDERLAY}" stroke="${THREAD_UNDERLAY}" stroke-width="${data.width * EMBROIDERY_SILHOUETTE.iconUnderlayScale}" stroke-linejoin="round"/>`;
  }
  if (silhouette.kind === "cord") {
    const paths = silhouette.paths.map((d) => `<path d="${d}"/>`).join("");
    const dot = silhouette.dot
      ? `<circle cx="${silhouette.dot.cx}" cy="${silhouette.dot.cy}" r="${silhouette.dot.r}" fill="${THREAD_UNDERLAY}"/>`
      : "";
    return `<g fill="none" stroke="${THREAD_UNDERLAY}" stroke-width="${EMBROIDERY_SILHOUETTE.cordStrokeWidth}" stroke-linecap="round" stroke-linejoin="round">${paths}</g>${dot}`;
  }
  return `<text x="${silhouette.x}" y="${silhouette.y}" text-anchor="middle" font-family="${silhouette.fontFamily}" font-weight="${silhouette.fontWeight}" font-size="${silhouette.fontSize}" letter-spacing="${silhouette.letterSpacing}" fill="${THREAD_UNDERLAY}" stroke="${THREAD_UNDERLAY}" stroke-width="${data.width * EMBROIDERY_SILHOUETTE.labelUnderlayScale}" stroke-linejoin="round">${silhouette.text}</text>`;
}

function previewSvg(iconData, labelData) {
  const cell = 150;
  const cols = 6;
  const iconSize = 96;
  const labelWidth = 132;
  const items = [
    ...Object.entries(CONTACT_ICON_ARTWORKS).map(([name, artwork], i) => ({
      name,
      artwork,
      data: iconData[name],
      x: i * cell + cell / 2,
      y: 85,
      size: iconSize
    })),
    ...Object.entries(CONTACT_LABEL_ARTWORKS).map(([name, artwork], i) => ({
      name,
      artwork,
      data: labelData[name],
      x: i * cell + cell / 2,
      y: 250,
      size: labelWidth
    }))
  ];
  let body = "";
  for (const item of items) {
    const { artwork, data } = item;
    const scale = item.size / artwork.view.width;
    const tx = item.x - (artwork.view.width / 2) * scale;
    const ty = item.y - (artwork.view.height / 2) * scale;
    const spec = embroideryLayerSpec(data);
    body += `<g transform="translate(${tx},${ty}) scale(${scale})">
      ${previewUnderlay(item)}
      <path d="${spec.allStitches}" fill="none" stroke="${spec.shadow.color}" stroke-opacity="${spec.shadow.opacity}" stroke-width="${spec.shadow.width}" stroke-linecap="round" stroke-linejoin="round" transform="translate(${spec.shadow.offset})"/>
      ${spec.tones.map((tone) => `<path d="${tone.d}" fill="none" stroke="${tone.color}" stroke-width="${data.width}" stroke-linecap="round" stroke-linejoin="round"/>`).join("")}
      <path d="${spec.allStitches}" fill="none" stroke="${spec.highlight.color}" stroke-opacity="${spec.highlight.opacity}" stroke-width="${spec.highlight.width}" stroke-linecap="round" stroke-linejoin="round" transform="translate(${spec.highlight.offset})"/>
    </g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * cell}" height="330">
    <defs><style>@font-face{font-family:'Miranda Sans';font-weight:700;src:url(data:font/woff2;base64,${FONT_BASE64}) format('woff2')}</style></defs>
    <rect width="100%" height="100%" fill="#a2693f"/>
    ${body}
  </svg>`;
}

function formatData(entries) {
  return Object.entries(entries)
    .map(([name, data]) => {
      const tones = data.tones
        .map((tone) => `      { color: "${tone.color}", d: ${JSON.stringify(tone.d)} }`)
        .join(",\n");
      return `  ${name}: {\n    width: ${data.width},\n    tones: [\n${tones}\n    ]\n  }`;
    })
    .join(",\n");
}

async function main() {
  const iconData = await digitizeCollection(CONTACT_ICON_ARTWORKS, "");
  const labelData = await digitizeCollection(CONTACT_LABEL_ARTWORKS, " label");

  const preview = previewSvg(iconData, labelData);
  const previewPath = process.env.EMBROIDERY_PREVIEW;
  if (previewPath) {
    await sharp(Buffer.from(preview)).png().toFile(previewPath);
  }

  const module = `// Generated by scripts/generate-embroidery.mjs. Do not edit by hand.
// Run \`pnpm generate:embroidery\` after changing contact icons or labels.
import type { EmbroideryStitches } from "./craft/embroidery/types";
export type { EmbroideryTone, EmbroideryStitches } from "./craft/embroidery/types";

export const ICON_STITCHES: Record<string, EmbroideryStitches> = {
${formatData(iconData)}
};

export const LABEL_STITCHES: Record<string, EmbroideryStitches> = {
${formatData(labelData)}
};
`;
  writeFileSync(path.join(ROOT, OUTPUT), module);
  console.log(`Wrote ${OUTPUT}`);
}

await main();
