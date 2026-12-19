// Deterministic leather surface recipes backed by pre-rendered raster
// textures. Each piece gets its own generated patch texture and slight
// hand-cut geometry variation.
const rem = (value: number) => `${value.toFixed(3)}rem`;

function tileCorner(seed: number, index: number): number {
  const unit = (((seed * (17 + index * 13) + index * 29) % 9) - 4) / 4;
  return 0.5 + unit * 0.06;
}

export function leatherVars(seed: number, options: { card?: boolean } = {}): string {
  if (options.card) {
    return [
      '--leather-texture:url("/leather-card.webp")',
      "--leather-pos:50% 46%"
    ].join(";");
  }

  const horizontal = [1, 2, 3, 4].map((index) => rem(tileCorner(seed, index))).join(" ");
  const vertical = [5, 6, 7, 8].map((index) => rem(tileCorner(seed, index))).join(" ");
  const tilt = ((((seed * 37) % 11) - 5) / 5) * 0.32;
  const posX = 42 + ((seed * 19) % 17);
  const posY = 42 + ((seed * 23) % 17);

  return [
    `--leather-texture:url("/leather-tile-${seed}.webp")`,
    `--leather-pos:${posX}% ${posY}%`,
    `--tile-tilt:${tilt.toFixed(3)}deg`,
    `--tile-radius:${horizontal} / ${vertical}`
  ].join(";");
}
