import { EMBROIDERY_SILHOUETTE } from "./render.ts";
import { EMBROIDERY_PAD, type EmbroideryArtwork } from "./types.ts";

export function embroideryMaskSvg(
  artwork: EmbroideryArtwork,
  options?: { fontBase64?: string }
): { svg: string; width: number; height: number } {
  const { view, silhouette } = artwork;
  const padUnits = EMBROIDERY_PAD / view.scale;
  const width = Math.round(view.width * view.scale) + EMBROIDERY_PAD * 2;
  const height = Math.round(view.height * view.scale) + EMBROIDERY_PAD * 2;
  const viewBox = `${-padUnits} ${-padUnits} ${view.width + padUnits * 2} ${view.height + padUnits * 2}`;
  const background = `<rect x="${-padUnits}" y="${-padUnits}" width="${view.width + padUnits * 2}" height="${view.height + padUnits * 2}" fill="white"/>`;

  if (silhouette.kind === "fill") {
    return {
      width,
      height,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}">
    ${background}
    <path d="${silhouette.d}" fill="black"/>
  </svg>`
    };
  }

  if (silhouette.kind === "cord") {
    let shape = `<g fill="none" stroke="black" stroke-width="${EMBROIDERY_SILHOUETTE.cordStrokeWidth}" stroke-linecap="round" stroke-linejoin="round">${silhouette.paths.map((p) => `<path d="${p}"/>`).join("")}</g>`;
    if (silhouette.dot) {
      const { dot } = silhouette;
      const whiteRadius = Number.isInteger(dot.r + 0.5) ? (dot.r + 0.5).toFixed(1) : `${dot.r + 0.5}`;
      const blackRadius = Number.isInteger(dot.r) ? dot.r.toFixed(1) : `${dot.r}`;
      shape += `
      <circle cx="${dot.cx}" cy="${dot.cy}" r="${whiteRadius}" fill="white"/>
      <circle cx="${dot.cx}" cy="${dot.cy}" r="${blackRadius}" fill="black"/>`;
    }
    return {
      width,
      height,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}">
      ${background}
      ${shape}
    </svg>`
    };
  }

  if (silhouette.kind === "text") {
    const fontBase64 = options?.fontBase64;
    if (typeof fontBase64 !== "string" || fontBase64.length === 0) {
      throw new Error("embroideryMaskSvg requires fontBase64 to render a text mask");
    }
    return {
      width,
      height,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}">
    <defs><style>@font-face{font-family:'Miranda Sans';font-weight:700;src:url(data:font/woff2;base64,${fontBase64}) format('woff2')}</style></defs>
    ${background}
    <text x="${silhouette.x}" y="${silhouette.y}" text-anchor="middle" font-family="${silhouette.fontFamily}" font-weight="${silhouette.fontWeight}" font-size="${silhouette.fontSize}" letter-spacing="${silhouette.letterSpacing}" fill="black">${silhouette.text}</text>
  </svg>`
    };
  }

  throw new Error("Unsupported embroidery silhouette");
}
