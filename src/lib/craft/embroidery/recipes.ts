import type { ContactIconName } from "../../contact-icons.ts";
import type { EmbroideryRecipe, SatinRecipe } from "./types.ts";

export const ICON_EMBROIDERY_RECIPES: Record<ContactIconName, EmbroideryRecipe> = {
  LinkedIn: {
    style: "tatami",
    field: "wave",
    spacing: 0.76,
    width: 0.86,
    stitchLength: 1.95,
    stitchGap: 0.2,
    seed: 11
  },
  GitHub: {
    style: "tatami",
    field: "concentric",
    spacing: 0.78,
    width: 0.86,
    stitchLength: 1.9,
    stitchGap: 0.2,
    seed: 23
  },
  Mastodon: {
    style: "satin",
    field: "normal",
    spacing: 0.68,
    width: 0.8,
    seed: 37
  },
  Bluesky: {
    style: "tatami",
    field: "radial",
    spacing: 0.76,
    width: 0.86,
    stitchLength: 1.95,
    stitchGap: 0.2,
    seed: 41
  },
  Threads: {
    style: "satin",
    field: "normal",
    spacing: 0.68,
    width: 0.8,
    seed: 53
  },
  Instagram: {
    style: "satin",
    field: "normal",
    spacing: 0.66,
    width: 0.78,
    seed: 67
  }
};

export const LABEL_EMBROIDERY_RECIPE = {
  style: "satin",
  field: "normal",
  spacing: 0.46,
  width: 0.55
} as const;

export function labelRecipe(text: string): SatinRecipe {
  return {
    ...LABEL_EMBROIDERY_RECIPE,
    seed: 100 + text.length * 17 + text.charCodeAt(0)
  };
}
