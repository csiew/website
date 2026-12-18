// Deterministic leather surface recipes: each piece gets its own dye mottle
// seed, crease set, sheen breakup and pore-grain tile/offset.
const uri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/\s+/g, " ").trim())}")`;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mottleSvg(seed: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480">
    <filter id="m" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.007 0.009" numOctaves="3" seed="${seed}" stitchTiles="stitch" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0.34 0.33 0.33 0 0  0.34 0.33 0.33 0 0  0.34 0.33 0.33 0 0  0 0 0 0 0.86" result="g"/>
      <feComponentTransfer in="g">
        <feFuncR type="linear" slope="1.5" intercept="-0.25"/>
        <feFuncG type="linear" slope="1.5" intercept="-0.25"/>
        <feFuncB type="linear" slope="1.5" intercept="-0.25"/>
      </feComponentTransfer>
    </filter>
    <rect width="480" height="480" filter="url(#m)"/>
  </svg>`;
}

const PATCH_CREASE_TEMPLATES = [
  "M 5 12 C 9 16 12 22 14 30",
  "M 93 6 C 88 10 84 16 81 24",
  "M 7 91 C 11 85 16 80 23 77",
  "M 94 89 C 88 86 82 81 77 74",
  "M 96 44 C 92 46 89 50 87 56",
  "M 3 58 C 7 60 10 64 11 70",
  "M 28 4 C 31 7 34 11 35 16",
  "M 67 97 C 65 93 62 90 58 88"
];

const CARD_CREASE_TEMPLATES = [
  "M 3 16 C 8 19 12 24 15 31",
  "M 97 12 C 91 16 86 22 83 30",
  "M 4 88 C 8 82 13 77 20 74",
  "M 96 86 C 90 83 85 78 81 71",
  "M 18 4 C 26 7 32 12 36 19",
  "M 83 96 C 78 93 73 91 68 90",
  "M 2 47 C 5 50 8 54 9 60",
  "M 98 55 C 94 57 91 61 89 67"
];

function creasesSvg(seed: number, card: boolean): string {
  const rand = rng(seed * 104729 + 31);
  const templates = [...(card ? CARD_CREASE_TEMPLATES : PATCH_CREASE_TEMPLATES)];
  const count = card ? 5 : 2 + (seed % 2);
  const num = (s: string) => parseFloat(s);
  const paths: string[] = [];
  for (let i = 0; i < count && templates.length; i++) {
    const pick = Math.floor(rand() * templates.length);
    const [template] = templates.splice(pick, 1);
    // The templates only use absolute M/C commands; jitter every coordinate.
    const jittered = template.replace(/-?\d+(?:\.\d+)?/g, (value) => {
      const n = num(value) + (rand() * 2 - 1) * 2.6;
      return (Math.round(n * 10) / 10).toString();
    });
    const dark = (0.06 + rand() * 0.03).toFixed(3);
    const light = (0.06 + rand() * 0.025).toFixed(3);
    const dx = (0.5 + rand() * 0.4).toFixed(2);
    const dy = (0.6 + rand() * 0.4).toFixed(2);
    paths.push(
      `<path d="${jittered}" stroke="#22140a" stroke-opacity="${dark}" vector-effect="non-scaling-stroke"/>`,
      `<path d="${jittered}" stroke="#fff4df" stroke-opacity="${light}" transform="translate(${dx} ${dy})" vector-effect="non-scaling-stroke"/>`
    );
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100" preserveAspectRatio="none">
    <g fill="none" stroke-width="1" stroke-linecap="round">${paths.join("")}</g>
  </svg>`;
}

function sheenSvg(seed: number, card: boolean): string {
  // Viewbox units: 300 x 180. The radial wash reaches zero at ~1/3 of the
  // width; the turbulence mask breaks the sheen into uneven patches.
  const freq = card ? "0.016" : "0.0085";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="180" viewBox="0 0 300 180" preserveAspectRatio="none">
    <defs>
      <radialGradient id="g" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="150">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.14"/>
        <stop offset="0.35" stop-color="#ffffff" stop-opacity="0.07"/>
        <stop offset="0.68" stop-color="#ffffff" stop-opacity="0.015"/>
        <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
      </radialGradient>
      <filter id="n" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="${seed}" stitchTiles="stitch" result="t"/>
        <feColorMatrix in="t" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.95 0.95 0.95 0 -0.72"/>
      </filter>
      <mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="180" style="mask-type:alpha">
        <rect width="300" height="180" filter="url(#n)"/>
      </mask>
    </defs>
    <rect width="300" height="180" fill="url(#g)" mask="url(#m)"/>
  </svg>`;
}

export function leatherVars(seed: number, options: { card?: boolean } = {}): string {
  const card = options.card ?? false;
  const mottleX = -((seed * 173 + 59) % 480);
  const mottleY = -((seed * 97 + 131) % 480);
  const grainX = -((seed * 211 + 47) % 512);
  const grainY = -((seed * 149 + 89) % 512);
  const pore = ((seed - 1) % 7) + 1;
  return [
    `--mottle:${uri(mottleSvg(seed))}`,
    `--mottle-pos:${mottleX}px ${mottleY}px`,
    `--creases:${uri(creasesSvg(seed, card))}`,
    `--sheen:${uri(sheenSvg(seed, card))}`,
    `--grain:url("/leather-pore-${pore}.png")`,
    `--grain-pos:${grainX}px ${grainY}px`
  ].join(";");
}
