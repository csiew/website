import { EMBROIDERY_CAST_SHADOW, THREAD_HIGHLIGHT, THREAD_SHADOW } from "./palette.ts";
import type { EmbroideryStitches, EmbroideryTone } from "./types.ts";

export type EmbroideryLayerSpec = {
  allStitches: string;
  tones: readonly EmbroideryTone[];
  shadow: { color: string; opacity: string; width: number; offset: string };
  highlight: { color: string; opacity: string; width: number; offset: string };
};

export function embroideryLayerSpec(stitches: EmbroideryStitches): EmbroideryLayerSpec {
  const allStitches = stitches.tones.map((t) => t.d).join("");
  return {
    allStitches,
    tones: stitches.tones,
    shadow: {
      color: THREAD_SHADOW,
      opacity: "0.38",
      width: stitches.width * 0.85,
      offset: "0.16 0.22"
    },
    highlight: {
      color: THREAD_HIGHLIGHT,
      opacity: "0.65",
      width: stitches.width * 0.34,
      offset: "-0.14 -0.19"
    }
  };
}

export const EMBROIDERY_SILHOUETTE = {
  castColor: EMBROIDERY_CAST_SHADOW,
  castOpacity: "0.30",
  fillCastOffset: "0.12 0.55",
  cordCastOffset: "0.1 0.55",
  labelCastOffset: "0.12 0.55",
  iconUnderlayScale: 0.62,
  labelUnderlayScale: 0.6,
  cordStrokeWidth: 3.8
} as const;
