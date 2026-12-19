import type { StitchBorderLayer } from "./types.ts";

export const STITCH_BORDER_LAYERS: readonly StitchBorderLayer[] = [
  { id: "dimples", className: "stitch-dimples", filter: true },
  { id: "pucker-dark", className: "stitch-pucker-dark", filter: true },
  { id: "pucker-light", className: "stitch-pucker-light", filter: true },
  { id: "shadow", className: "stitch-shadow", filter: true, transform: "translate(0.25 0.75)" },
  { id: "holes", className: "stitch-holes", filter: false },
  { id: "base", className: "stitch-base", filter: false },
  { id: "speckles", className: "stitch-speckles", filter: false },
  {
    id: "highlight",
    className: "stitch-highlight",
    filter: false,
    transform: "translate(-0.25 -0.35)"
  }
];
