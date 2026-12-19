import { existsSync, readdirSync, readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CONTACT_ICONS } from "../../src/lib/contact-icons";
import { CONTACT_LINKS } from "../../src/lib/contact";
import {
  EMBROIDERY_CAST_SHADOW,
  THREAD,
  THREAD_HIGHLIGHT,
  THREAD_SHADOW,
  THREAD_SHEEN_TONES,
  THREAD_UNDERLAY,
  embroideryIds
} from "../../src/lib/craft/embroidery/palette";
import {
  EMBROIDERY_SILHOUETTE,
  embroideryLayerSpec
} from "../../src/lib/craft/embroidery/render";
import {
  CONTACT_ICON_ARTWORKS,
  CONTACT_LABEL_ARTWORKS,
  LABEL_LAYOUT,
  MIRANDA_SANS_FONT_PATH,
  contactIconArtwork,
  contactLabelArtwork
} from "../../src/lib/craft/embroidery/artwork";
import {
  ICON_EMBROIDERY_RECIPES,
  LABEL_EMBROIDERY_RECIPE,
  labelRecipe
} from "../../src/lib/craft/embroidery/recipes";
import { DIRECTION_FIELDS } from "../../src/lib/craft/embroidery/fields";
import { STITCH_STYLES } from "../../src/lib/craft/embroidery/styles";
import {
  polylineAngle,
  polylineLengths,
  simplify,
  slicePolyline,
  type Point
} from "../../src/lib/craft/embroidery/geometry";
import {
  computeField,
  digitizeEmbroidery
} from "../../src/lib/craft/embroidery/digitize";
import { embroideryMaskSvg } from "../../src/lib/craft/embroidery/mask";
import {
  EMBROIDERY_PAD,
  type EmbroideryArtwork,
  type EmbroideryMask,
  type EmbroideryRecipe,
  type EmbroideryStitches,
  type EmbroideryView
} from "../../src/lib/craft/embroidery/types";
import {
  clamp01,
  fbm,
  hash2,
  periodicFbm,
  periodicValueNoise,
  smoothstep,
  valueNoise,
  worley
} from "../../src/lib/craft/textures/noise";
import {
  LEATHER_CARD,
  LEATHER_TILES,
  LEATHER_TEXTURES,
  leatherCardVars,
  leatherSurfaceVars,
  leatherTileVars,
  type LeatherTextureSpec
} from "../../src/lib/craft/textures/leather";
import { renderLeatherTexture } from "../../src/lib/craft/textures/leather-render";
import {
  PAPER_DARK,
  PAPER_LIGHT,
  PAPER_TEXTURES,
  paperSurfaceVars,
  type PaperTextureSpec
} from "../../src/lib/craft/textures/paper";
import { renderPaperTexture } from "../../src/lib/craft/textures/paper-render";
import {
  STITCH_BORDER_LAYERS,
  buildStitchBorderPaths,
  type StitchLayerId
} from "../../src/lib/craft/stitching";
import {
  MENUBAR_FLARE,
  MENUBAR_LIFT,
  MENUBAR_STITCH_DASH,
  MENUBAR_STITCH_INSET,
  MENUBAR_STITCH_LAYERS,
  MENUBAR_STITCH_WIDTH,
  buildMenubarSheetGeometry
} from "../../src/lib/craft/chrome/menubar";

const ICON_NAMES = ["LinkedIn", "GitHub", "Mastodon", "Bluesky", "Threads", "Instagram"] as const;

function fieldContext(
  view: EmbroideryView,
  gradient = { fieldX: new Float32Array(1), fieldY: new Float32Array(1) },
  mask: EmbroideryMask = {
    width: 1,
    height: 1,
    inside: new Uint8Array(1),
    scale: view.scale
  }
) {
  return { view, mask, gradient };
}

function expectVectorClose(vector: [number, number] | null | undefined, expected: readonly [number, number]) {
  expect(vector).not.toBeNull();
  expect(vector).toBeDefined();
  if (!vector) return;
  expect(Number.isFinite(vector[0]), "x is finite").toBe(true);
  expect(Number.isFinite(vector[1]), "y is finite").toBe(true);
  expect(vector[0]).toBeCloseTo(expected[0], 5);
  expect(vector[1]).toBeCloseTo(expected[1], 5);
  expect(Math.hypot(vector[0], vector[1])).toBeCloseTo(1, 5);
}

function parseTags(svg: string, tag: string): Record<string, string>[] {
  const tags = svg.match(new RegExp(`<${tag}\\b[^>]*>`, "g")) ?? [];
  return tags.map((markup) => {
    const attrs: Record<string, string> = {};
    for (const match of markup.matchAll(/([A-Za-z_:][\w:.-]*)="([^"]*)"/g)) {
      attrs[match[1]] = match[2];
    }
    return attrs;
  });
}

describe("craft rendering library", () => {
  it("craft embroidery palette and layer spec keep the shared thread values and stroke ratios", () => {
    expect(THREAD_SHEEN_TONES).toEqual([
      "#b69f78",
      "#c7b28b",
      "#d8c4a1",
      "#e9dcc0",
      "#f6ebd6",
      "#fff9ed"
    ]);
    expect(THREAD).toBe("#e9dcc0");
    expect(THREAD).toBe(THREAD_SHEEN_TONES[3]);
    expect(THREAD_UNDERLAY).toBe("#b39d77");
    expect(THREAD_SHADOW).toBe("#5b4527");
    expect(THREAD_HIGHLIGHT).toBe("#fff7e4");
    expect(EMBROIDERY_CAST_SHADOW).toBe("#241608");
    expect(embroideryIds("x")).toEqual({ blur: "embroidery-blur-x" });
    expect(embroideryIds("icon-github")).toEqual({ blur: "embroidery-blur-icon-github" });

    const stitches: EmbroideryStitches = {
      width: 0.8,
      tones: [
        { color: THREAD_SHEEN_TONES[2], d: "M1 1L2 2" },
        { color: THREAD, d: "M3 3L4 4" },
        { color: THREAD_SHEEN_TONES[4], d: "M5 5L6 6" }
      ]
    };
    const spec = embroideryLayerSpec(stitches);

    expect(spec.allStitches).toBe("M1 1L2 2M3 3L4 4M5 5L6 6");
    expect(spec.tones).toEqual(stitches.tones);

    expect(spec.shadow.color).toBe(THREAD_SHADOW);
    expect(spec.shadow.opacity).toBe("0.38");
    expect(spec.shadow.width).toBe(stitches.width * 0.85);
    expect(spec.shadow.offset).toBe("0.16 0.22");

    expect(spec.highlight.color).toBe(THREAD_HIGHLIGHT);
    expect(spec.highlight.opacity).toBe("0.65");
    expect(spec.highlight.width).toBe(stitches.width * 0.34);
    expect(spec.highlight.offset).toBe("-0.14 -0.19");

    expect(EMBROIDERY_SILHOUETTE.castColor).toBe(EMBROIDERY_CAST_SHADOW);
    expect(EMBROIDERY_SILHOUETTE.castColor).toBe("#241608");
    expect(EMBROIDERY_SILHOUETTE.castOpacity).toBe("0.30");
    expect(EMBROIDERY_SILHOUETTE.fillCastOffset).toBe("0.12 0.55");
    expect(EMBROIDERY_SILHOUETTE.cordCastOffset).toBe("0.1 0.55");
    expect(EMBROIDERY_SILHOUETTE.labelCastOffset).toBe("0.12 0.55");
    expect(EMBROIDERY_SILHOUETTE.iconUnderlayScale).toBe(0.62);
    expect(EMBROIDERY_SILHOUETTE.labelUnderlayScale).toBe(0.6);
    expect(EMBROIDERY_SILHOUETTE.cordStrokeWidth).toBe(3.8);
  });

  it("craft embroidery recipes and artwork keep icon and label layout values", () => {
    const expectedRecipes = {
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

    expect(Object.keys(ICON_EMBROIDERY_RECIPES)).toEqual([...ICON_NAMES]);
    expect(Object.keys(CONTACT_ICON_ARTWORKS)).toEqual([...ICON_NAMES]);
    expect(Object.keys(CONTACT_ICONS)).toEqual([...ICON_NAMES]);
    expect(ICON_EMBROIDERY_RECIPES).toEqual(expectedRecipes);

    expect(LABEL_EMBROIDERY_RECIPE).toEqual({
      spacing: 0.46,
      width: 0.55,
      style: "satin",
      field: "normal"
    });
    for (const text of ["LinkedIn", "GitHub", "Instagram", "Melbourne"]) {
      const seed = 100 + text.length * 17 + text.charCodeAt(0);
      expect(labelRecipe(text)).toEqual({ ...LABEL_EMBROIDERY_RECIPE, seed });
    }
    expect(labelRecipe("LinkedIn").seed).toBe(312);

    expect(LABEL_LAYOUT).toEqual({
      view: { width: 42, height: 9.2, scale: 10 },
      x: 21,
      y: 7.05,
      fontSize: 7.4,
      fontFamily: "Miranda Sans",
      maskFontWeight: 800,
      maskLetterSpacing: -0.148
    });
    expect(MIRANDA_SANS_FONT_PATH).toBe("public/fonts/miranda-sans-var.woff2");

    const iconView: EmbroideryView = { width: 24, height: 24, scale: 8 };
    const labelView: EmbroideryView = { width: 42, height: 9.2, scale: 10 };
    for (const name of ICON_NAMES) {
      const artwork = CONTACT_ICON_ARTWORKS[name];
      expect(artwork.view, `${name} icon view`).toEqual(iconView);
      expect(artwork.recipe, `${name} icon recipe`).toEqual(ICON_EMBROIDERY_RECIPES[name]);
      expect(contactIconArtwork(name), `${name} helper descriptor`).toEqual(artwork);
      expect(typeof artwork.id).toBe("string");
      expect(artwork.id.length).toBeGreaterThan(0);

      const source = CONTACT_ICONS[name];
      if (source.kind === "fill") {
        expect(artwork.silhouette, `${name} fill silhouette`).toEqual({ kind: "fill", d: source.d });
      } else {
        expect(source.dot, `${name} structured cord dot`).toEqual({ cx: 17.4, cy: 8.1, r: 1.5 });
        expect(artwork.silhouette, `${name} cord silhouette`).toEqual({
          kind: "cord",
          paths: source.cord,
          dot: source.dot
        });
      }
    }
    const instagram = CONTACT_ICONS.Instagram;
    expect(instagram.kind).toBe("cord");
    if (instagram.kind === "cord") {
      expect(instagram.dot).toEqual({ cx: 17.4, cy: 8.1, r: 1.5 });
    }
    const instagramArtwork = CONTACT_ICON_ARTWORKS.Instagram;
    expect(instagramArtwork.silhouette.kind).toBe("cord");
    if (instagramArtwork.silhouette.kind === "cord") {
      expect(instagramArtwork.silhouette.dot).toEqual({ cx: 17.4, cy: 8.1, r: 1.5 });
    }

    const titles = CONTACT_LINKS.map((link) => link.title);
    expect(titles).toEqual([...ICON_NAMES]);
    expect(Object.keys(CONTACT_LABEL_ARTWORKS)).toEqual([...ICON_NAMES]);
    for (const title of titles) {
      const artwork = CONTACT_LABEL_ARTWORKS[title];
      expect(artwork.view, `${title} label view`).toEqual(labelView);
      expect(artwork.recipe, `${title} label recipe`).toEqual(labelRecipe(title));
      expect(artwork.silhouette, `${title} label silhouette`).toEqual({
        kind: "text",
        text: title,
        x: 21,
        y: 7.05,
        fontSize: 7.4,
        fontFamily: "Miranda Sans",
        fontWeight: 800,
        letterSpacing: -0.148
      });
      expect(contactLabelArtwork(title), `${title} label helper`).toEqual(artwork);
      expect(typeof artwork.id).toBe("string");
      expect(artwork.id.length).toBeGreaterThan(0);
    }
  });

  it("craft embroidery direction field registry covers normal, wave, concentric and radial", () => {
    expect(EMBROIDERY_PAD).toBe(2);
    expect(Object.keys(DIRECTION_FIELDS).sort()).toEqual(["concentric", "normal", "radial", "wave"]);

    const view24: EmbroideryView = { width: 24, height: 24, scale: 8 };
    const viewWide: EmbroideryView = { width: 40, height: 20, scale: 8 };

    const wave = DIRECTION_FIELDS.wave;
    const waveCenter = wave(12, 12, fieldContext(view24));
    expectVectorClose(waveCenter, [Math.cos(-0.07), Math.sin(-0.07)]);
    expect(wave(12, 12, fieldContext(view24))).toEqual(waveCenter);
    const waveWideCenter = wave(20, 10, fieldContext(viewWide));
    expectVectorClose(waveWideCenter, [Math.cos(-0.07), Math.sin(-0.07)]);
    const waveOffset = wave(10, 8, fieldContext(view24));
    const waveWideOffset = wave(18, 6, fieldContext(viewWide));
    expect(waveOffset).not.toBeNull();
    expect(waveWideOffset).not.toBeNull();
    if (waveOffset && waveWideOffset) {
      expect(Number.isFinite(waveOffset[0])).toBe(true);
      expect(Number.isFinite(waveOffset[1])).toBe(true);
      expect(waveWideOffset[0]).toBeCloseTo(waveOffset[0], 6);
      expect(waveWideOffset[1]).toBeCloseTo(waveOffset[1], 6);
      expect(Math.hypot(waveOffset[0], waveOffset[1])).toBeCloseTo(1, 5);
      expect(wave(10, 8, fieldContext(view24))).toEqual(waveOffset);
    }
    expectVectorClose(waveOffset, [
      Math.cos(-0.14 + 0.1 * Math.sin((10 - 12) * 0.18) + 0.07 * Math.cos((8 - 12) * 0.2)),
      Math.sin(-0.14 + 0.1 * Math.sin((10 - 12) * 0.18) + 0.07 * Math.cos((8 - 12) * 0.2))
    ]);

    const concentric = DIRECTION_FIELDS.concentric;
    expectVectorClose(concentric(12, 12, fieldContext(view24)), [1, 0]);
    expectVectorClose(concentric(12.2, 12, fieldContext(view24)), [1, 0]);
    expectVectorClose(concentric(14, 12, fieldContext(view24)), [0, 1]);
    expectVectorClose(concentric(12, 14, fieldContext(view24)), [-1, 0]);
    expectVectorClose(concentric(14, 14, fieldContext(view24)), [
      -Math.SQRT1_2,
      Math.SQRT1_2
    ]);
    expect(concentric(14, 14, fieldContext(view24))).toEqual(concentric(14, 14, fieldContext(view24)));
    expectVectorClose(concentric(20, 10, fieldContext(viewWide)), [1, 0]);
    expectVectorClose(concentric(20.2, 10, fieldContext(viewWide)), [1, 0]);
    expectVectorClose(concentric(22, 10, fieldContext(viewWide)), [0, 1]);
    expectVectorClose(concentric(20, 12, fieldContext(viewWide)), [-1, 0]);

    const radial = DIRECTION_FIELDS.radial;
    expectVectorClose(radial(12, 12, fieldContext(view24)), [1, 0]);
    expectVectorClose(radial(12.2, 12, fieldContext(view24)), [1, 0]);
    expectVectorClose(radial(14, 12, fieldContext(view24)), [1, 0]);
    expectVectorClose(radial(12, 14, fieldContext(view24)), [0, 1]);
    expectVectorClose(radial(10, 12, fieldContext(view24)), [-1, 0]);
    expectVectorClose(radial(14, 14, fieldContext(view24)), [Math.SQRT1_2, Math.SQRT1_2]);
    expect(radial(14, 14, fieldContext(view24))).toEqual(radial(14, 14, fieldContext(view24)));
    expectVectorClose(radial(20, 10, fieldContext(viewWide)), [1, 0]);
    expectVectorClose(radial(20.2, 10, fieldContext(viewWide)), [1, 0]);
    expectVectorClose(radial(22, 10, fieldContext(viewWide)), [1, 0]);
    expectVectorClose(radial(20, 12, fieldContext(viewWide)), [0, 1]);
    expectVectorClose(radial(18, 10, fieldContext(viewWide)), [-1, 0]);

    const normal = DIRECTION_FIELDS.normal;
    const normalView: EmbroideryView = { width: 10, height: 10, scale: 1 };
    const normalMask: EmbroideryMask = {
      width: 14,
      height: 14,
      inside: new Uint8Array(14 * 14),
      scale: 1
    };
    const gradient = {
      fieldX: new Float32Array(14 * 14),
      fieldY: new Float32Array(14 * 14)
    };
    const px = Math.round(2 * normalView.scale + EMBROIDERY_PAD - 0.5);
    const py = Math.round(2 * normalView.scale + EMBROIDERY_PAD - 0.5);
    const idx = py * normalMask.width + px;
    gradient.fieldX[idx] = 3;
    gradient.fieldY[idx] = 4;

    expectVectorClose(normal(2, 2, fieldContext(normalView, gradient, normalMask)), [0.6, 0.8]);
    expect(normal(-2, 2, fieldContext(normalView, gradient, normalMask))).toBeNull();
    expect(normal(12, 2, fieldContext(normalView, gradient, normalMask))).toBeNull();
    expect(normal(2, 12, fieldContext(normalView, gradient, normalMask))).toBeNull();

    const zeroGradient = {
      fieldX: new Float32Array(14 * 14),
      fieldY: new Float32Array(14 * 14)
    };
    expect(normal(2, 2, fieldContext(normalView, zeroGradient, normalMask))).toBeNull();
  });

  it("craft embroidery stitch style registry covers satin and tatami", () => {
    expect(Object.keys(STITCH_STYLES).sort()).toEqual(["satin", "tatami"]);

    const satinRecipe: EmbroideryRecipe = {
      style: "satin",
      field: "normal",
      spacing: 0.68,
      width: 0.8,
      seed: 1
    };
    const satinStreamline: Point[] = [
      [0, 0],
      [2, 0],
      [5, 0],
      [8, 0],
      [10, 0]
    ];
    const satinLengths = polylineLengths(satinStreamline);
    const satinSnapshot = satinStreamline.map(([x, y]) => [x, y]);
    const satinRecipeSnapshot = { ...satinRecipe };
    const satinCalls: Point[][] = [];
    let satinRngCalls = 0;
    STITCH_STYLES.satin(satinStreamline, satinLengths, {
      recipe: satinRecipe,
      rng: () => {
        satinRngCalls++;
        return 0.5;
      },
      addPolyline: (pts) => {
        satinCalls.push(pts.map(([x, y]) => [x, y] as Point));
      }
    });

    expect(satinCalls).toHaveLength(1);
    expect(satinRngCalls).toBe(0);
    expect(satinCalls[0]).toHaveLength(5);
    expect(satinCalls[0][0][0]).toBeCloseTo(0.4);
    expect(satinCalls[0][0][1]).toBeCloseTo(0);
    expect(satinCalls[0][1]).toEqual([2, 0]);
    expect(satinCalls[0][2]).toEqual([5, 0]);
    expect(satinCalls[0][3]).toEqual([8, 0]);
    expect(satinCalls[0][4][0]).toBeCloseTo(9.6);
    expect(satinCalls[0][4][1]).toBeCloseTo(0);
    expect(satinStreamline).toEqual(satinSnapshot);
    expect(satinLengths).toEqual([0, 2, 5, 8, 10]);
    expect(satinRecipe).toEqual(satinRecipeSnapshot);

    const shortStreamline: Point[] = [
      [0, 0],
      [0.8, 0]
    ];
    const shortLengths = polylineLengths(shortStreamline);
    const shortCalls: Point[][] = [];
    STITCH_STYLES.satin(shortStreamline, shortLengths, {
      recipe: satinRecipe,
      rng: () => 0.5,
      addPolyline: (pts) => {
        shortCalls.push(pts.map(([x, y]) => [x, y] as Point));
      }
    });
    expect(shortCalls).toHaveLength(1);
    expect(shortCalls[0]).toHaveLength(2);
    expect(shortCalls[0][0][0]).toBeCloseTo(0.34);
    expect(shortCalls[0][0][1]).toBeCloseTo(0);
    expect(shortCalls[0][1][0]).toBeCloseTo(0.46);
    expect(shortCalls[0][1][1]).toBeCloseTo(0);

    const tatamiRecipe: EmbroideryRecipe = {
      style: "tatami",
      field: "wave",
      spacing: 0.76,
      width: 0.86,
      stitchLength: 1.95,
      stitchGap: 0.2,
      seed: 11
    };
    const tatamiStreamline: Point[] = [
      [0, 0],
      [5, 0]
    ];
    const tatamiLengths = polylineLengths(tatamiStreamline);
    const tatamiSnapshot = tatamiStreamline.map(([x, y]) => [x, y]);
    const tatamiRecipeSnapshot = { ...tatamiRecipe };
    const tatamiCalls: Point[][] = [];
    let tatamiRngCalls = 0;
    STITCH_STYLES.tatami(tatamiStreamline, tatamiLengths, {
      recipe: tatamiRecipe,
      rng: () => {
        tatamiRngCalls++;
        return 0.5;
      },
      addPolyline: (pts) => {
        tatamiCalls.push(pts.map(([x, y]) => [x, y] as Point));
      }
    });

    expect(tatamiRngCalls).toBe(1);
    expect(tatamiCalls).toHaveLength(2);
    expect(tatamiCalls[0][0][0]).toBeCloseTo(1.075);
    expect(tatamiCalls[0][0][1]).toBeCloseTo(0);
    expect(tatamiCalls[0][1][0]).toBeCloseTo(2.165);
    expect(tatamiCalls[0][1][1]).toBeCloseTo(0);
    expect(tatamiCalls[1][0][0]).toBeCloseTo(3.225);
    expect(tatamiCalls[1][0][1]).toBeCloseTo(0);
    expect(tatamiCalls[1][1][0]).toBeCloseTo(4.315);
    expect(tatamiCalls[1][1][1]).toBeCloseTo(0);
    expect(tatamiCalls[1][0][0] - tatamiCalls[0][0][0]).toBeCloseTo(2.15);
    expect(tatamiStreamline).toEqual(tatamiSnapshot);
    expect(tatamiLengths).toEqual([0, 5]);
    expect(tatamiRecipe).toEqual(tatamiRecipeSnapshot);
  });

  it("craft embroidery digitizes a synthetic mask deterministically", () => {
    expect(polylineLengths([[0, 0], [3, 4], [3, 8]])).toEqual([0, 5, 9]);
    expect(slicePolyline([[0, 0], [3, 4], [3, 8]], [0, 5, 9], 2.5, 7)).toEqual([
      [1.5, 2],
      [3, 4],
      [3, 6]
    ]);
    const raw: Point[] = [
      [0, 0],
      [0.1, 0],
      [1, 0],
      [1.1, 0],
      [2, 0]
    ];
    expect(simplify(raw)).toEqual([
      [0, 0],
      [1, 0],
      [2, 0]
    ]);
    expect(simplify(raw, 1.5)).toEqual([
      [0, 0],
      [2, 0]
    ]);
    expect(simplify([[0, 0], [3, 4]])).toEqual([
      [0, 0],
      [3, 4]
    ]);
    expect(polylineAngle([[0, 0], [1, 0], [2, 0]])).toBeCloseTo(0, 6);
    expect(polylineAngle([[0, 0], [0, 1], [0, 2]])).toBeCloseTo(Math.PI / 2, 6);
    expect(polylineAngle([[0, 0], [1, 1], [2, 2]])).toBeCloseTo(Math.PI / 4, 6);

    const view: EmbroideryView = { width: 24, height: 24, scale: 2 };
    const width = Math.round(view.width * view.scale) + EMBROIDERY_PAD * 2;
    const height = Math.round(view.height * view.scale) + EMBROIDERY_PAD * 2;
    expect(width).toBe(52);
    expect(height).toBe(52);
    const inside = new Uint8Array(width * height);
    for (let y = 16; y <= 35; y++) {
      for (let x = 16; x <= 35; x++) {
        inside[y * width + x] = 1;
      }
    }
    const mask: EmbroideryMask = { width, height, inside, scale: view.scale };
    const maskSnapshot = inside.slice();

    const field = computeField(mask);
    expect(field.fieldX).toBeInstanceOf(Float32Array);
    expect(field.fieldY).toBeInstanceOf(Float32Array);
    expect(field.fieldX).toHaveLength(width * height);
    expect(field.fieldY).toHaveLength(width * height);
    expect(Array.from(field.fieldX).every(Number.isFinite)).toBe(true);
    expect(Array.from(field.fieldY).every(Number.isFinite)).toBe(true);
    expect(Array.from(field.fieldX).some((value) => value !== 0)).toBe(true);

    const recipes: EmbroideryRecipe[] = [
      { style: "satin", field: "normal", spacing: 0.9, width: 0.8, seed: 3 },
      {
        style: "tatami",
        field: "wave",
        spacing: 1.1,
        width: 0.86,
        stitchLength: 1.9,
        stitchGap: 0.2,
        seed: 5
      }
    ];
    for (const recipe of recipes) {
      const artwork: EmbroideryArtwork = {
        id: `synthetic-${recipe.style}`,
        view,
        silhouette: { kind: "fill", d: "M0 0h24v24H0z" },
        recipe
      };
      const first = digitizeEmbroidery(artwork, mask);
      const second = digitizeEmbroidery(artwork, mask);
      expect(second, `${recipe.style} digitisation is deterministic`).toEqual(first);
      expect(first.width, `${recipe.style} thread width`).toBe(recipe.width);
      expect(first.tones.length, `${recipe.style} tone groups`).toBeGreaterThan(0);
      let stitchCount = 0;
      for (const tone of first.tones) {
        expect(tone.d.startsWith("M"), `${recipe.style} path starts with M`).toBe(true);
        expect(THREAD_SHEEN_TONES, `${recipe.style} tone uses shared palette`).toContain(tone.color);
        expect(tone.d.length).toBeGreaterThan(1);
        stitchCount += tone.d.match(/M/g)?.length ?? 0;
      }
      expect(stitchCount, `${recipe.style} emits stitches`).toBeGreaterThan(0);
    }
    expect(Array.from(mask.inside)).toEqual(Array.from(maskSnapshot));
  });

  it("craft embroidery mask builder renders pure masks and requires font bytes for text", () => {
    const root = resolve(import.meta.dirname, "../..");
    const maskSource = readFileSync(resolve(root, "src/lib/craft/embroidery/mask.ts"), "utf8");
    expect(maskSource, "mask builder exports embroideryMaskSvg").toMatch(
      /export\s+function\s+embroideryMaskSvg\b/
    );
    expect(maskSource, "mask builder does not import sharp").not.toMatch(/from\s+["']sharp["']/);
    expect(maskSource, "mask builder does not import filesystem modules").not.toMatch(
      /from\s+["'](?:node:)?fs(?:\/promises)?["']/
    );
    expect(maskSource, "mask builder does not import path").not.toMatch(
      /from\s+["'](?:node:)?path["']/
    );

    const linkedIn = CONTACT_ICON_ARTWORKS.LinkedIn;
    expect(linkedIn.silhouette.kind).toBe("fill");
    if (linkedIn.silhouette.kind !== "fill") throw new Error("LinkedIn artwork must be a fill silhouette");
    const fillMask = embroideryMaskSvg(linkedIn);
    expect(fillMask.width).toBe(Math.round(linkedIn.view.width * linkedIn.view.scale) + EMBROIDERY_PAD * 2);
    expect(fillMask.height).toBe(Math.round(linkedIn.view.height * linkedIn.view.scale) + EMBROIDERY_PAD * 2);
    expect(fillMask.width).toBe(196);
    expect(fillMask.height).toBe(196);
    expect(typeof fillMask.svg).toBe("string");
    expect(parseTags(fillMask.svg, "rect").some((rect) => rect.fill === "white")).toBe(true);
    const fillPaths = parseTags(fillMask.svg, "path");
    expect(
      fillPaths.some((path) => path.d === linkedIn.silhouette.d && path.fill === "black"),
      "fill mask renders the silhouette path in black"
    ).toBe(true);
    expect(parseTags(fillMask.svg, "circle")).toHaveLength(0);

    const instagram = CONTACT_ICON_ARTWORKS.Instagram;
    expect(instagram.silhouette.kind).toBe("cord");
    if (instagram.silhouette.kind !== "cord") throw new Error("Instagram artwork must be a cord silhouette");
    const dot = instagram.silhouette.dot;
    expect(dot).toEqual({ cx: 17.4, cy: 8.1, r: 1.5 });
    if (!dot) throw new Error("Instagram artwork must define its dot");
    const cordMask = embroideryMaskSvg(instagram);
    expect(cordMask.width).toBe(Math.round(instagram.view.width * instagram.view.scale) + EMBROIDERY_PAD * 2);
    expect(cordMask.height).toBe(Math.round(instagram.view.height * instagram.view.scale) + EMBROIDERY_PAD * 2);
    expect(cordMask.width).toBe(196);
    expect(cordMask.height).toBe(196);
    expect(typeof cordMask.svg).toBe("string");
    expect(parseTags(cordMask.svg, "rect").some((rect) => rect.fill === "white")).toBe(true);
    const cordGroups = parseTags(cordMask.svg, "g");
    expect(
      cordGroups.some(
        (group) =>
          group.fill === "none" &&
          group.stroke === "black" &&
          group["stroke-width"] === "3.8" &&
          group["stroke-linecap"] === "round" &&
          group["stroke-linejoin"] === "round"
      ),
      "cord mask strokes cord paths"
    ).toBe(true);
    const cordPaths = parseTags(cordMask.svg, "path").map((path) => path.d);
    expect(cordPaths).toEqual([...instagram.silhouette.paths]);
    const circles = parseTags(cordMask.svg, "circle");
    expect(circles).toHaveLength(2);
    const whiteDot = circles.find((circle) => circle.fill === "white");
    const blackDot = circles.find((circle) => circle.fill === "black");
    expect(whiteDot).toBeDefined();
    expect(blackDot).toBeDefined();
    if (whiteDot && blackDot) {
      expect(Number(whiteDot.cx)).toBe(dot.cx);
      expect(Number(whiteDot.cy)).toBe(dot.cy);
      expect(Number(whiteDot.r)).toBe(dot.r + 0.5);
      expect(Number(blackDot.cx)).toBe(dot.cx);
      expect(Number(blackDot.cy)).toBe(dot.cy);
      expect(Number(blackDot.r)).toBe(dot.r);
    }

    const labelText = "GitHub";
    const labelArtwork: EmbroideryArtwork = {
      id: "label-test",
      view: LABEL_LAYOUT.view,
      silhouette: {
        kind: "text",
        text: labelText,
        x: LABEL_LAYOUT.x,
        y: LABEL_LAYOUT.y,
        fontSize: LABEL_LAYOUT.fontSize,
        fontFamily: LABEL_LAYOUT.fontFamily,
        fontWeight: LABEL_LAYOUT.maskFontWeight,
        letterSpacing: LABEL_LAYOUT.maskLetterSpacing
      },
      recipe: { ...LABEL_EMBROIDERY_RECIPE, seed: 1 }
    };

    expect(() => embroideryMaskSvg(labelArtwork)).toThrow();
    expect(() => embroideryMaskSvg(labelArtwork, {})).toThrow();

    const fontBase64 = "dGVzdC1mb250LWJ5dGVz";
    const labelMask = embroideryMaskSvg(labelArtwork, { fontBase64 });
    expect(labelMask.width).toBe(
      Math.round(LABEL_LAYOUT.view.width * LABEL_LAYOUT.view.scale) + EMBROIDERY_PAD * 2
    );
    expect(labelMask.height).toBe(
      Math.round(LABEL_LAYOUT.view.height * LABEL_LAYOUT.view.scale) + EMBROIDERY_PAD * 2
    );
    expect(labelMask.width).toBe(424);
    expect(labelMask.height).toBe(96);
    expect(typeof labelMask.svg).toBe("string");
    expect(labelMask.svg).toContain("@font-face");
    expect(labelMask.svg).toContain(`base64,${fontBase64}`);
    expect(labelMask.svg).toContain(labelText);
    expect(parseTags(labelMask.svg, "rect").some((rect) => rect.fill === "white")).toBe(true);
    const texts = parseTags(labelMask.svg, "text");
    expect(texts).toHaveLength(1);
    const textAttrs = texts[0];
    expect(Number(textAttrs.x)).toBe(LABEL_LAYOUT.x);
    expect(Number(textAttrs.y)).toBe(LABEL_LAYOUT.y);
    expect(textAttrs["text-anchor"]).toBe("middle");
    expect(textAttrs["font-family"]).toBe(LABEL_LAYOUT.fontFamily);
    expect(textAttrs["font-family"]).toBe("Miranda Sans");
    expect(Number(textAttrs["font-weight"])).toBe(LABEL_LAYOUT.maskFontWeight);
    expect(Number(textAttrs["font-size"])).toBe(LABEL_LAYOUT.fontSize);
    expect(Number(textAttrs["letter-spacing"])).toBe(LABEL_LAYOUT.maskLetterSpacing);
    expect(textAttrs.fill).toBe("black");
    expect(labelMask.svg).toContain(`>${labelText}</text>`);
  });

  it("craft leather manifest follows contact links and emits stable texture urls", () => {
    expect(LEATHER_TILES).toHaveLength(CONTACT_LINKS.length);
    expect(LEATHER_TILES).toHaveLength(6);

    const seeds = LEATHER_TILES.map((tile) => tile.recipe.seed);
    expect(seeds).toEqual([2, 3, 4, 5, 6, 7]);

    const ids = LEATHER_TILES.map((tile) => tile.id);
    const fileNames = LEATHER_TILES.map((tile) => tile.fileName);
    const urls = LEATHER_TILES.map((tile) => tile.url);
    expect(ids).toEqual(["tile-2", "tile-3", "tile-4", "tile-5", "tile-6", "tile-7"]);
    expect(fileNames).toEqual([
      "leather-tile-2.webp",
      "leather-tile-3.webp",
      "leather-tile-4.webp",
      "leather-tile-5.webp",
      "leather-tile-6.webp",
      "leather-tile-7.webp"
    ]);
    expect(urls).toEqual([
      "/leather-tile-2.webp",
      "/leather-tile-3.webp",
      "/leather-tile-4.webp",
      "/leather-tile-5.webp",
      "/leather-tile-6.webp",
      "/leather-tile-7.webp"
    ]);
    expect(new Set(ids).size, "tile ids are unique").toBe(LEATHER_TILES.length);
    expect(new Set(fileNames).size, "tile file names are unique").toBe(LEATHER_TILES.length);
    expect(new Set(urls).size, "tile urls are unique").toBe(LEATHER_TILES.length);

    expect(LEATHER_CARD).toEqual({
      id: "card",
      fileName: "leather-card.webp",
      url: "/leather-card.webp",
      quality: 72,
      recipe: {
        width: 896,
        height: 896,
        seed: 1,
        base: [0xe9 / 255, 0xcd / 255, 0xa0 / 255],
        grainCell: 9.2,
        poreCell: 3.85,
        creaseCount: 4,
        scratchCount: 4,
        creaseScale: 1.3
      }
    });

    LEATHER_TILES.forEach((tile, index) => {
      const seed = index + 2;
      expect(tile, `tile ${index} id`).toMatchObject({ id: `tile-${seed}` });
      expect(tile, `tile ${index} file name`).toMatchObject({ fileName: `leather-tile-${seed}.webp` });
      expect(tile, `tile ${index} url`).toMatchObject({ url: `/leather-tile-${seed}.webp` });
      expect(tile.quality, `tile ${index} quality`).toBe(72);
      expect(tile.recipe, `tile ${index} recipe`).toEqual({
        width: 448,
        height: 448,
        seed,
        base: [0xa2 / 255, 0x69 / 255, 0x3f / 255],
        grainCell: 13.6,
        poreCell: 5.1,
        creaseCount: 1 + (seed % 2),
        scratchCount: 1,
        toneShift: ((seed * 37) % 9 - 4) * 0.006,
        creaseScale: 1
      });
    });

    expect(LEATHER_TEXTURES).toEqual([LEATHER_CARD, ...LEATHER_TILES]);
    expect(LEATHER_TEXTURES).toHaveLength(CONTACT_LINKS.length + 1);
    expect(LEATHER_TEXTURES.map((texture) => texture.id)).toEqual([
      "card",
      "tile-2",
      "tile-3",
      "tile-4",
      "tile-5",
      "tile-6",
      "tile-7"
    ]);
    for (const texture of LEATHER_TEXTURES) {
      expect(texture.id, "texture id is non-empty").not.toBe("");
      expect(texture.fileName, `${texture.id} file name is webp`).toMatch(/\.webp$/);
      expect(texture.url, `${texture.id} url is rooted`).toBe(`/${texture.fileName}`);
      expect(texture.url.startsWith("/"), `${texture.id} url starts with /`).toBe(true);
      expect(texture.quality, `${texture.id} quality`).toBe(72);
      expect(texture.recipe.width, `${texture.id} width`).toBeGreaterThan(0);
      expect(texture.recipe.height, `${texture.id} height`).toBeGreaterThan(0);
    }
    expect(new Set(LEATHER_TEXTURES.map((texture) => texture.id)).size).toBe(LEATHER_TEXTURES.length);
    expect(new Set(LEATHER_TEXTURES.map((texture) => texture.fileName)).size).toBe(LEATHER_TEXTURES.length);
    expect(new Set(LEATHER_TEXTURES.map((texture) => texture.url)).size).toBe(LEATHER_TEXTURES.length);
  });

  it("craft leather renderer is deterministic and validates tile indices", () => {
    const hash = hash2(3, 4, 5);
    expect(hash).toBe(hash2(3, 4, 5));
    expect(hash).toBeGreaterThanOrEqual(0);
    expect(hash).toBeLessThanOrEqual(1);
    expect(hash2(-2, 7, 11)).not.toBe(hash);

    const noise = valueNoise(1.25, 2.5, 3);
    expect(noise).toBe(valueNoise(1.25, 2.5, 3));
    expect(noise).toBeGreaterThanOrEqual(0);
    expect(noise).toBeLessThanOrEqual(1);
    expect(fbm(1.5, 2.5, 7)).toBe(fbm(1.5, 2.5, 7));
    expect(Number.isFinite(fbm(1.5, 2.5, 7))).toBe(true);

    const cells = { f1: 0, f2: 0, id: 0 };
    worley(3.2, 4.1, 5, 2, cells);
    expect(Number.isFinite(cells.f1)).toBe(true);
    expect(Number.isFinite(cells.f2)).toBe(true);
    expect(cells.f2).toBeGreaterThanOrEqual(cells.f1);
    expect(cells.id).toBeGreaterThanOrEqual(0);
    expect(cells.id).toBeLessThanOrEqual(1);

    expect(clamp01(-1)).toBe(0);
    expect(clamp01(0.3)).toBe(0.3);
    expect(clamp01(2)).toBe(1);
    expect(smoothstep(0, 1, 0)).toBe(0);
    expect(smoothstep(0, 1, 1)).toBe(1);
    expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5, 6);

    const spec: LeatherTextureSpec = {
      id: "tile-2",
      fileName: "leather-tile-2.webp",
      url: "/leather-tile-2.webp",
      quality: 72,
      recipe: {
        width: 32,
        height: 24,
        seed: 2,
        base: [0.6, 0.4, 0.2],
        grainCell: 6,
        poreCell: 2.5,
        creaseCount: 1,
        scratchCount: 1,
        toneShift: 0.01,
        creaseScale: 1
      }
    };
    const first = renderLeatherTexture(spec);
    const second = renderLeatherTexture(spec);
    expect(first).toBeInstanceOf(Uint8Array);
    expect(second).toBeInstanceOf(Uint8Array);
    expect(first).toHaveLength(spec.recipe.width * spec.recipe.height * 3);
    expect(second).toEqual(first);
    for (let index = 0; index < first.length; index++) {
      expect(Number.isInteger(first[index]), `byte ${index} is an integer`).toBe(true);
      expect(first[index], `byte ${index} is in range`).toBeGreaterThanOrEqual(0);
      expect(first[index], `byte ${index} is in range`).toBeLessThanOrEqual(255);
    }
    expect(Array.from(first).some((value) => value !== 0), "renderer emits pixels").toBe(true);

    const differentSeed = renderLeatherTexture({
      ...spec,
      recipe: { ...spec.recipe, seed: 3 }
    });
    expect(differentSeed, "different seeds change pixels").not.toEqual(first);
    const differentTone = renderLeatherTexture({
      ...spec,
      recipe: { ...spec.recipe, toneShift: 0.02 }
    });
    expect(differentTone, "different tone shift changes pixels").not.toEqual(first);

    for (const badIndex of [6, -1, 1.5, Number.NaN]) {
      expect(() => leatherSurfaceVars({ kind: "tile", index: badIndex })).toThrow(RangeError);
      expect(() => leatherTileVars(badIndex)).toThrow(RangeError);
    }
  });

  it("craft leather surface vars match card and tile seed geometry", () => {
    const cardVars = '--leather-texture:url("/leather-card.webp");--leather-pos:50% 46%';
    expect(leatherCardVars()).toBe(cardVars);
    expect(leatherSurfaceVars({ kind: "card" })).toBe(cardVars);

    const rem = (value: number) => `${value.toFixed(3)}rem`;
    const tileCorner = (seed: number, index: number): number => {
      const unit = (((seed * (17 + index * 13) + index * 29) % 9) - 4) / 4;
      return 0.5 + unit * 0.06;
    };
    const expectedTileVars = (index: number): string => {
      const seed = index + 2;
      const horizontal = [1, 2, 3, 4].map((slot) => rem(tileCorner(seed, slot))).join(" ");
      const vertical = [5, 6, 7, 8].map((slot) => rem(tileCorner(seed, slot))).join(" ");
      const tilt = ((((seed * 37) % 11) - 5) / 5) * 0.32;
      const posX = 42 + ((seed * 19) % 17);
      const posY = 42 + ((seed * 23) % 17);
      return [
        `--leather-texture:url("/leather-tile-${seed}.webp")`,
        `--leather-pos:${posX}% ${posY}%`,
        `--tile-tilt:${tilt.toFixed(3)}deg`,
        `--tile-radius:${horizontal} / ${vertical}`
      ].join(";");
    };

    const tileStrings: string[] = [];
    for (let index = 0; index < LEATHER_TILES.length; index++) {
      const expected = expectedTileVars(index);
      expect(leatherTileVars(index), `tile ${index} helper vars`).toBe(expected);
      expect(leatherSurfaceVars({ kind: "tile", index }), `tile ${index} surface vars`).toBe(expected);
      expect(expected, `tile ${index} uses manifest url`).toContain(
        `url("${LEATHER_TILES[index].url}")`
      );
      tileStrings.push(expected);
    }
    expect(new Set(tileStrings).size, "tile vars are unique per link").toBe(LEATHER_TILES.length);

    for (const badIndex of [6, -1, 1.5, Number.NaN]) {
      expect(() => leatherTileVars(badIndex)).toThrow(RangeError);
      expect(() => leatherSurfaceVars({ kind: "tile", index: badIndex })).toThrow(RangeError);
    }
  });

  it("craft paper manifest, renderer and surface vars keep deterministic texture recipes", () => {
    expect(PAPER_TEXTURES).toEqual([PAPER_LIGHT, PAPER_DARK]);
    expect(PAPER_LIGHT).toMatchObject({
      id: "light",
      fileName: "paper-grain-light.webp",
      url: "/paper-grain-light.webp",
      quality: 70
    });
    expect(PAPER_DARK).toMatchObject({
      id: "dark",
      fileName: "paper-grain-dark.webp",
      url: "/paper-grain-dark.webp",
      quality: 70
    });
    for (const texture of PAPER_TEXTURES) {
      expect(texture.recipe.width, `${texture.id} width`).toBe(512);
      expect(texture.recipe.height, `${texture.id} height`).toBe(512);
      expect(texture.recipe.width % texture.recipe.cloudCell, "cloud cells tile").toBe(0);
      expect(texture.recipe.height % texture.recipe.cloudCell, "cloud cells tile").toBe(0);
      expect(texture.recipe.fibreCount, `${texture.id} fibres`).toBeGreaterThan(0);
      expect(texture.recipe.fleckCount, `${texture.id} flecks`).toBeGreaterThan(0);
      expect(Number.isInteger(texture.recipe.seed), `${texture.id} seed`).toBe(true);
      expect(texture.recipe.base).toHaveLength(3);
      for (const channel of texture.recipe.base) {
        expect(channel).toBeGreaterThanOrEqual(0);
        expect(channel).toBeLessThanOrEqual(1);
      }
    }
    expect(paperSurfaceVars()).toBe(
      '--paper-grain-light:url("/paper-grain-light.webp");--paper-grain-dark:url("/paper-grain-dark.webp")'
    );

    expect(periodicValueNoise(0.25, 0.75, 4, 4, 9)).toBe(
      periodicValueNoise(0.25, 0.75, 4, 4, 9)
    );
    expect(periodicValueNoise(0, 0.25, 4, 4, 9)).toBeCloseTo(
      periodicValueNoise(4, 0.25, 4, 4, 9),
      10
    );
    expect(periodicValueNoise(0.25, 0, 4, 4, 9)).toBeCloseTo(
      periodicValueNoise(0.25, 4, 4, 4, 9),
      10
    );
    expect(Number.isFinite(periodicFbm(0.3, 0.6, 4, 4, 11, 4))).toBe(true);
    expect(periodicFbm(0, 0.4, 4, 4, 11, 3)).toBeCloseTo(periodicFbm(4, 0.4, 4, 4, 11, 3), 10);

    const spec: PaperTextureSpec = {
      id: "light",
      fileName: "paper-test.webp",
      url: "/paper-test.webp",
      quality: 70,
      recipe: {
        width: 64,
        height: 64,
        seed: 3,
        base: [0.9, 0.85, 0.75],
        cloudCell: 16,
        cloudStrength: 0.05,
        fibreCount: 18,
        fibreLength: 10,
        fibreStrength: 0.1,
        fleckCount: 12,
        fleckStrength: 0.12,
        grainStrength: 0.04
      }
    };
    const first = renderPaperTexture(spec);
    const second = renderPaperTexture(spec);
    expect(first).toBeInstanceOf(Uint8Array);
    expect(first).toEqual(second);
    expect(first).toHaveLength(spec.recipe.width * spec.recipe.height * 3);
    let minimum = Infinity;
    let maximum = -Infinity;
    for (let index = 0; index < first.length; index++) {
      expect(Number.isInteger(first[index])).toBe(true);
      expect(first[index]).toBeGreaterThanOrEqual(0);
      expect(first[index]).toBeLessThanOrEqual(255);
      minimum = Math.min(minimum, first[index]);
      maximum = Math.max(maximum, first[index]);
    }
    expect(maximum, "paper renderer emits texture variation").toBeGreaterThan(minimum);
    const differentSeed = renderPaperTexture({
      ...spec,
      recipe: { ...spec.recipe, seed: 4 }
    });
    expect(differentSeed, "different paper seeds change pixels").not.toEqual(first);

    const light = renderPaperTexture(PAPER_LIGHT);
    const dark = renderPaperTexture(PAPER_DARK);
    const mean = (pixels: Uint8Array) =>
      pixels.reduce((sum, value) => sum + value, 0) / pixels.length;
    expect(mean(light), "light paper is brighter than dark paper").toBeGreaterThan(mean(dark));
  });

  it("craft stitch border is deterministic and returns all eight layer paths", () => {
    const layerIds: StitchLayerId[] = [
      "dimples",
      "pucker-dark",
      "pucker-light",
      "shadow",
      "holes",
      "base",
      "speckles",
      "highlight"
    ];
    const options = { width: 320, height: 180, radius: 12, inset: 8, seed: 3 };
    const snapshot = { ...options };

    const first = buildStitchBorderPaths(options);
    const second = buildStitchBorderPaths(options);
    expect(first, "builder returns paths for a regular box").not.toBeNull();
    expect(second, "builder returns paths deterministically").not.toBeNull();
    if (!first || !second) return;

    expect(second).toEqual(first);
    expect(Object.keys(first).sort()).toEqual([...layerIds].sort());
    for (const id of layerIds) {
      const path = first[id];
      expect(typeof path, `${id} path is a string`).toBe("string");
      expect(path.length, `${id} path is non-empty`).toBeGreaterThan(0);
      expect(path.startsWith("M"), `${id} path starts with a move command`).toBe(true);
      expect(path, `${id} path rounds coordinates to two decimals`).not.toMatch(/\.\d{3,}/);
    }

    const differentSeed = buildStitchBorderPaths({ ...options, seed: 4 });
    expect(differentSeed, "different seed returns paths").not.toBeNull();
    expect(differentSeed, "different seed changes paths").not.toEqual(first);

    const defaults = buildStitchBorderPaths({
      ...options,
      threadWidth: 1.6,
      dash: 5,
      gap: 4
    });
    expect(defaults, "default geometry options match explicit defaults").toEqual(first);

    const differentThreadWidth = buildStitchBorderPaths({ ...options, threadWidth: 2.4 });
    expect(differentThreadWidth, "different thread width returns paths").not.toBeNull();
    expect(differentThreadWidth, "different thread width changes paths").not.toEqual(first);
    const differentDash = buildStitchBorderPaths({ ...options, dash: 3 });
    expect(differentDash, "different dash returns paths").not.toBeNull();
    expect(differentDash, "different dash changes paths").not.toEqual(first);
    const differentGap = buildStitchBorderPaths({ ...options, gap: 2 });
    expect(differentGap, "different gap returns paths").not.toBeNull();
    expect(differentGap, "different gap changes paths").not.toEqual(first);

    const zeroRadius = buildStitchBorderPaths({ ...options, radius: 0 });
    const negativeRadius = buildStitchBorderPaths({ ...options, radius: -10 });
    expect(zeroRadius, "zero radius still yields paths").not.toBeNull();
    expect(negativeRadius, "negative radius still yields paths").not.toBeNull();
    if (zeroRadius && negativeRadius) {
      expect(zeroRadius, "zero and negative radius clamp to the same minimum radius").toEqual(
        negativeRadius
      );
      for (const id of layerIds) {
        expect(zeroRadius[id], `${id} path contains finite numbers`).not.toMatch(/NaN|Infinity/);
        expect(zeroRadius[id].startsWith("M"), `${id} clamped path starts with M`).toBe(true);
      }
    }

    expect(options, "builder does not mutate its options").toEqual(snapshot);
  });

  it("craft stitch border returns null for boxes too small to fit stitches", () => {
    const tooNarrow = buildStitchBorderPaths({
      width: 23,
      height: 30,
      radius: 4,
      inset: 4,
      seed: 1
    });
    const tooShort = buildStitchBorderPaths({
      width: 320,
      height: 23,
      radius: 4,
      inset: 4,
      seed: 1
    });
    const insetTooLarge = buildStitchBorderPaths({
      width: 24,
      height: 120,
      radius: 0,
      inset: 8,
      seed: 1
    });
    const perimeterTooSmall = buildStitchBorderPaths({
      width: 24,
      height: 24,
      radius: 0,
      inset: 7,
      seed: 1
    });

    expect(tooNarrow, "width below 24 returns null").toBeNull();
    expect(tooShort, "height below 24 returns null").toBeNull();
    expect(insetTooLarge, "inner width below 10 returns null").toBeNull();
    expect(perimeterTooSmall, "inner perimeter below 40 returns null").toBeNull();

    const layerIds: StitchLayerId[] = [
      "dimples",
      "pucker-dark",
      "pucker-light",
      "shadow",
      "holes",
      "base",
      "speckles",
      "highlight"
    ];
    const smallestValid = buildStitchBorderPaths({
      width: 30,
      height: 30,
      radius: 2,
      inset: 4,
      seed: 1
    });
    expect(smallestValid, "valid small box returns paths").not.toBeNull();
    if (!smallestValid) return;
    expect(Object.keys(smallestValid).sort()).toEqual([...layerIds].sort());
    for (const id of layerIds) {
      expect(typeof smallestValid[id], `${id} small-box path is a string`).toBe("string");
      expect(smallestValid[id].length, `${id} small-box path is non-empty`).toBeGreaterThan(0);
      expect(smallestValid[id].startsWith("M"), `${id} small-box path starts with M`).toBe(true);
    }
  });

  it("craft stitch border layers preserve paint order, classes and transforms", () => {
    const expected: ReadonlyArray<{
      id: StitchLayerId;
      className: string;
      filter: boolean;
      transform?: string;
    }> = [
      { id: "dimples", className: "stitch-dimples", filter: true },
      { id: "pucker-dark", className: "stitch-pucker-dark", filter: true },
      { id: "pucker-light", className: "stitch-pucker-light", filter: true },
      {
        id: "shadow",
        className: "stitch-shadow",
        filter: true,
        transform: "translate(0.25 0.75)"
      },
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

    expect(STITCH_BORDER_LAYERS).toHaveLength(8);
    expect(STITCH_BORDER_LAYERS.map((layer) => layer.id)).toEqual(expected.map((layer) => layer.id));
    STITCH_BORDER_LAYERS.forEach((layer, index) => {
      expect(layer.id, `layer ${index} id`).toBe(expected[index].id);
      expect(layer.className, `layer ${index} className`).toBe(expected[index].className);
      expect(layer.filter, `layer ${index} filter flag`).toBe(expected[index].filter);
      expect(layer.transform, `layer ${index} transform`).toBe(expected[index].transform);
    });

    const paths = buildStitchBorderPaths({
      width: 320,
      height: 180,
      radius: 12,
      inset: 8,
      seed: 3
    });
    expect(paths, "builder returns paths for layer contract check").not.toBeNull();
    if (!paths) return;
    const pathKeys = Object.keys(paths);
    expect(new Set(pathKeys)).toEqual(new Set(STITCH_BORDER_LAYERS.map((layer) => layer.id)));
    for (const layer of STITCH_BORDER_LAYERS) {
      expect(typeof paths[layer.id], `${layer.id} path exists for descriptor`).toBe("string");
    }
  });

  it("craft menubar geometry builds clip, dyes and stitch paths for active and no-active pages", () => {
    const tabs = [
      { key: "home", left: 30, top: 8, right: 108, bottom: 48 },
      { key: "projects", left: 124, top: 8, right: 222, bottom: 48 },
      { key: "posts", left: 238, top: 8, right: 316, bottom: 48 }
    ];
    const input = (activeKey: string | null) => ({
      width: 900,
      height: 72,
      bandTop: 48,
      bandBottom: 72,
      radius: 18,
      tabs: tabs.map((tab) => ({ ...tab })),
      activeKey
    });
    const tabKeys = ["home", "projects", "posts"];
    const expectClosedPath = (path: string | null | undefined, label: string) => {
      expect(typeof path, `${label} is a string`).toBe("string");
      if (typeof path !== "string") return;
      expect(path.length, `${label} is non-empty`).toBeGreaterThan(0);
      expect(path.startsWith("M"), `${label} starts with M`).toBe(true);
      expect(path.endsWith("Z"), `${label} ends with Z`).toBe(true);
      expect(path, `${label} has no NaN or Infinity`).not.toMatch(/NaN|Infinity/);
    };

    const projects = buildMenubarSheetGeometry(input("projects"));
    expect(projects.clipPath.startsWith("M0"), "clip starts at the top-left corner").toBe(true);
    expect(projects.clipPath, "clip is closed").toContain("Z");
    expect(projects.clipPath.endsWith("Z"), "clip ends with Z").toBe(true);
    expect(projects.clipPath, "clip includes curved fillets").toMatch(/C/);
    expect(projects.clipPath, "clip includes rounded tab arcs").toMatch(/A/);

    expect(projects.activeDye, "active dye exists for the active tab").not.toBeNull();
    expectClosedPath(projects.activeDye, "active dye");
    expect(Object.keys(projects.inactiveDyes), "inactive dye keys exclude the active tab").toEqual([
      "home",
      "posts"
    ]);
    expect(
      Object.prototype.hasOwnProperty.call(projects.inactiveDyes, "projects"),
      "active tab has no inactive dye"
    ).toBe(false);
    for (const key of ["home", "posts"]) {
      expectClosedPath(projects.inactiveDyes[key], `${key} inactive dye`);
    }

    expectClosedPath(projects.activeStitch, "active stitch");
    expect(projects.activeStitch, "active stitch follows the active tab arc").toMatch(/A/);
    expect(Object.keys(projects.tabStitches), "tab stitch keys cover every tab").toEqual(tabKeys);
    for (const key of tabKeys) {
      expectClosedPath(projects.tabStitches[key], `${key} tab stitch`);
    }

    const noActive = buildMenubarSheetGeometry(input(null));
    expect(noActive.clipPath.startsWith("M0"), "no-active clip starts at the top-left corner").toBe(true);
    expect(noActive.clipPath, "no-active clip is closed").toContain("Z");
    expect(noActive.activeDye, "no active dye without an active tab").toBeNull();
    expect(Object.keys(noActive.inactiveDyes), "no-active dyes cover all tabs").toEqual(tabKeys);
    for (const key of tabKeys) {
      expectClosedPath(noActive.inactiveDyes[key], `${key} no-active dye`);
      expectClosedPath(noActive.tabStitches[key], `${key} no-active tab stitch`);
    }
    expect(Object.keys(noActive.tabStitches)).toEqual(tabKeys);
    expect(noActive.activeStitch, "no-active stitch is the inset bar rectangle").toBe(
      "M5 67 L5 53 L895 53 L895 67 Z"
    );
    expect(noActive.activeStitch.startsWith("M5"), "no-active stitch starts at M5").toBe(true);
    expect(noActive.activeStitch.endsWith("Z"), "no-active stitch ends with Z").toBe(true);
    expect(noActive.activeStitch, "no-active stitch has no tab curves or arcs").not.toMatch(/[CA]/);

    const missingActive = buildMenubarSheetGeometry(input("missing"));
    expect(missingActive.activeDye, "unknown active key has no active dye").toBeNull();
    expect(Object.keys(missingActive.inactiveDyes), "unknown active key dyes every tab").toEqual(tabKeys);
    expect(missingActive.activeStitch, "unknown active key falls back to the bar stitch").toBe(
      noActive.activeStitch
    );

    for (const activeKey of tabKeys) {
      const active = buildMenubarSheetGeometry(input(activeKey));
      expectClosedPath(active.activeDye, `${activeKey} active dye`);
      expectClosedPath(active.activeStitch, `${activeKey} active stitch`);
      expect(active.clipPath.startsWith("M0"), `${activeKey} clip starts at M0`).toBe(true);
      expect(active.clipPath.endsWith("Z"), `${activeKey} clip ends with Z`).toBe(true);
      expect(Object.keys(active.inactiveDyes), `${activeKey} inactive dye keys`).toEqual(
        tabKeys.filter((key) => key !== activeKey)
      );
      expect(Object.keys(active.tabStitches), `${activeKey} tab stitch keys`).toEqual(tabKeys);
      for (const key of tabKeys) {
        expectClosedPath(active.tabStitches[key], `${activeKey} active / ${key} tab stitch`);
      }
    }
  });

  it("craft menubar geometry is deterministic and preserves tab loop keys", () => {
    const sampleInput = (activeKey: string | null) => ({
      width: 900,
      height: 72,
      bandTop: 48,
      bandBottom: 72,
      radius: 18,
      tabs: [
        { key: "home", left: 30, top: 8, right: 108, bottom: 48 },
        { key: "projects", left: 124, top: 8, right: 222, bottom: 48 },
        { key: "posts", left: 238, top: 8, right: 316, bottom: 48 }
      ],
      activeKey
    });
    const expectRoundedPath = (path: string, label: string) => {
      expect(typeof path, `${label} is a string`).toBe("string");
      expect(path.length, `${label} is non-empty`).toBeGreaterThan(0);
      expect(path, `${label} has no NaN or Infinity`).not.toMatch(/NaN|Infinity/);
      expect(path, `${label} coordinates use at most one decimal place`).not.toMatch(/\.\d{2,}/);
      for (const match of path.matchAll(/-?\d+(?:\.\d+)?/g)) {
        expect(Number.isFinite(Number(match[0])), `${label} value ${match[0]} is finite`).toBe(true);
      }
    };

    const input = sampleInput("projects");
    const snapshot = JSON.parse(JSON.stringify(input));
    const first = buildMenubarSheetGeometry(input);
    const second = buildMenubarSheetGeometry(input);
    expect(second, "same input produces identical geometry").toEqual(first);
    expect(input, "builder does not mutate its input").toEqual(snapshot);
    expect(input.tabs, "builder does not replace the tab list").toEqual(snapshot.tabs);
    expect(input.tabs).toHaveLength(3);

    const tabKeys = ["home", "projects", "posts"];
    expect(Object.keys(first.tabStitches), "tab stitch keys preserve tab order").toEqual(tabKeys);
    expect(Object.keys(first.inactiveDyes), "inactive dye keys preserve tab order").toEqual([
      "home",
      "posts"
    ]);

    const paths: [string, string][] = [
      ["clip", first.clipPath],
      ["active dye", first.activeDye ?? ""],
      ...Object.entries(first.inactiveDyes).map(
        ([key, value]): [string, string] => [`inactive dye ${key}`, value]
      ),
      ["active stitch", first.activeStitch],
      ...Object.entries(first.tabStitches).map(
        ([key, value]): [string, string] => [`tab stitch ${key}`, value]
      )
    ];
    for (const [label, path] of paths) {
      expectRoundedPath(path, label);
    }
    for (const key of tabKeys) {
      expect(first.tabStitches[key].endsWith("Z"), `${key} tab loop is closed`).toBe(true);
    }

    const reordered = buildMenubarSheetGeometry({
      ...sampleInput("zeta"),
      tabs: [
        { key: "zeta", left: 30, top: 8, right: 108, bottom: 48 },
        { key: "alpha", left: 124, top: 8, right: 222, bottom: 48 },
        { key: "omega", left: 238, top: 8, right: 316, bottom: 48 }
      ]
    });
    expect(Object.keys(reordered.tabStitches).sort()).toEqual(["alpha", "omega", "zeta"]);
    expect(Object.keys(reordered.tabStitches)).toEqual(["zeta", "alpha", "omega"]);
    expect(Object.keys(reordered.inactiveDyes)).toEqual(["alpha", "omega"]);
    for (const key of ["zeta", "alpha", "omega"]) {
      expectRoundedPath(reordered.tabStitches[key], `${key} reordered tab stitch`);
      expect(reordered.tabStitches[key].endsWith("Z"), `${key} reordered loop is closed`).toBe(true);
    }

    const noActiveInput = sampleInput(null);
    const noActiveSnapshot = JSON.parse(JSON.stringify(noActiveInput));
    const noActiveFirst = buildMenubarSheetGeometry(noActiveInput);
    const noActiveSecond = buildMenubarSheetGeometry(noActiveInput);
    expect(noActiveSecond, "no-active geometry is deterministic").toEqual(noActiveFirst);
    expect(noActiveInput, "no-active builder does not mutate its input").toEqual(noActiveSnapshot);
    expect(Object.keys(noActiveFirst.tabStitches)).toEqual(tabKeys);
    expect(Object.keys(noActiveFirst.inactiveDyes)).toEqual(tabKeys);
    for (const key of tabKeys) {
      expectRoundedPath(noActiveFirst.tabStitches[key], `${key} no-active tab stitch`);
      expect(noActiveFirst.tabStitches[key].endsWith("Z"), `${key} no-active loop is closed`).toBe(
        true
      );
    }
    expectRoundedPath(noActiveFirst.clipPath, "no-active clip");
    expectRoundedPath(noActiveFirst.activeStitch, "no-active active stitch");
    for (const [key, value] of Object.entries(noActiveFirst.inactiveDyes)) {
      expectRoundedPath(value, `${key} no-active inactive dye`);
    }
  });

  it("craft menubar stitch layers keep colors, offsets and paint order", () => {
    expect(MENUBAR_STITCH_WIDTH).toBe("1.6");
    expect(MENUBAR_STITCH_DASH).toBe("6 5");
    expect(MENUBAR_FLARE).toBe(22);
    expect(MENUBAR_LIFT).toBe(20);
    expect(MENUBAR_STITCH_INSET).toBe(5);

    expect(MENUBAR_STITCH_LAYERS).toHaveLength(3);
    expect(MENUBAR_STITCH_LAYERS.map((layer) => layer.kind)).toEqual([
      "shadow",
      "highlight",
      "main"
    ]);
    expect(MENUBAR_STITCH_LAYERS.map((layer) => layer.activeAttribute)).toEqual([
      "data-sheet-stitch-active-shadow",
      "data-sheet-stitch-active-highlight",
      "data-sheet-stitch-active"
    ]);
    expect(
      new Set(MENUBAR_STITCH_LAYERS.map((layer) => layer.activeAttribute)).size,
      "active stitch attributes are unique"
    ).toBe(3);

    const [shadow, highlight, main] = MENUBAR_STITCH_LAYERS;
    expect(shadow).toEqual({
      kind: "shadow",
      activeAttribute: "data-sheet-stitch-active-shadow",
      stroke: "#000000",
      strokeOpacity: "0.16",
      transform: "translate(0.8 1)"
    });
    expect(highlight).toEqual({
      kind: "highlight",
      activeAttribute: "data-sheet-stitch-active-highlight",
      stroke: "#ffffff",
      strokeOpacity: "0.18",
      transform: "translate(-0.6 -0.6)"
    });
    expect(main).toEqual({
      kind: "main",
      activeAttribute: "data-sheet-stitch-active",
      stroke: "#2a1c0e",
      strokeOpacity: "0.55"
    });
    expect(main.transform).toBeUndefined();
    expect(main, "main layer omits transform").not.toHaveProperty("transform");
    expect(shadow.transform).toBe("translate(0.8 1)");
    expect(highlight.transform).toBe("translate(-0.6 -0.6)");
  });

  it("WEB-FRAME-011: shares craft renderers, generators and DOM binders without duplicated implementation", () => {
    const root = resolve(import.meta.dirname, "../..");
    const stripComments = (source: string) =>
      source
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/^\s*\/\/.*$/gm, "");
    const read = (path: string) => stripComments(readFileSync(resolve(root, path), "utf8"));
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = resolve(dir, entry.name);
        return entry.isDirectory() ? walk(full) : [full];
      });

    const requiredFiles = [
      "src/lib/craft/embroidery/types.ts",
      "src/lib/craft/embroidery/palette.ts",
      "src/lib/craft/embroidery/recipes.ts",
      "src/lib/craft/embroidery/artwork.ts",
      "src/lib/craft/embroidery/geometry.ts",
      "src/lib/craft/embroidery/fields.ts",
      "src/lib/craft/embroidery/styles.ts",
      "src/lib/craft/embroidery/digitize.ts",
      "src/lib/craft/embroidery/mask.ts",
      "src/lib/craft/embroidery/render.ts",
      "src/lib/craft/embroidery/index.ts",
      "src/lib/craft/textures/noise.ts",
      "src/lib/craft/textures/leather.ts",
      "src/lib/craft/textures/leather-render.ts",
      "src/lib/craft/textures/paper.ts",
      "src/lib/craft/textures/paper-render.ts",
      "src/lib/craft/textures/index.ts",
      "scripts/lib/generate-textures.mjs",
      "scripts/generate-paper-textures.mjs",
      "src/lib/craft/stitching/types.ts",
      "src/lib/craft/stitching/layers.ts",
      "src/lib/craft/stitching/border.ts",
      "src/lib/craft/stitching/index.ts",
      "src/lib/craft/chrome/menubar.ts",
      "src/components/Embroidery.astro",
      "src/components/FeltDefs.astro",
      "src/scripts/menubar.ts",
      "src/styles/surfaces.css",
      "src/styles/stitching.css"
    ];
    for (const path of requiredFiles) {
      expect(existsSync(resolve(root, path)), `${path} exists`).toBe(true);
    }
    expect(existsSync(resolve(root, "src/lib/embroidery.ts")), "old embroidery module removed").toBe(
      false
    );
    expect(existsSync(resolve(root, "src/lib/leather.ts")), "old leather module removed").toBe(
      false
    );

    for (const component of ["ContactIcon.astro", "StitchedLabel.astro"]) {
      const source = read(`src/components/${component}`);
      expect(source, `${component} imports Embroidery.astro`).toMatch(
        /import\s+Embroidery\s+from\s+["']\.\/Embroidery\.astro["']/
      );
      expect(source, `${component} renders Embroidery`).toMatch(/<Embroidery\b/);
      expect(source, `${component} does not duplicate embroidery layer markup`).not.toMatch(
        /embroidery-shadow|embroidery-highlight|data\.tones\.map/
      );
    }

    const embroidery = read("src/components/Embroidery.astro");
    expect(embroidery, "Embroidery.astro imports embroideryLayerSpec").toMatch(
      /import\s*\{[^}]*\bembroideryLayerSpec\b[^}]*\}\s*from\s*["'][^"']*craft\/embroidery\/render(?:\.ts)?["']/
    );
    for (const layerClass of ["embroidery-shadow", "embroidery-thread", "embroidery-highlight"]) {
      expect(embroidery, `Embroidery.astro owns .${layerClass}`).toMatch(
        new RegExp(`\\b${layerClass}\\b`)
      );
    }

    const stitchBorder = read("src/components/StitchBorder.astro");
    expect(stitchBorder, "StitchBorder.astro imports STITCH_BORDER_LAYERS").toMatch(
      /import\s*\{[^}]*\bSTITCH_BORDER_LAYERS\b[^}]*\}\s*from\s*["'][^"']*craft\/stitching(?:\/index)?(?:\.ts)?["']/
    );
    expect(stitchBorder, "StitchBorder.astro maps STITCH_BORDER_LAYERS").toMatch(
      /STITCH_BORDER_LAYERS\s*\.map\s*\(/
    );
    expect(stitchBorder, "StitchBorder.astro has no hardcoded stitch layer classes").not.toMatch(
      /\bstitch-(?:dimples|pucker-dark|pucker-light|shadow|holes|base|speckles|highlight)\b/
    );

    const menuBar = read("src/components/MenuBar.astro");
    expect(menuBar, "MenuBar.astro imports FeltDefs").toMatch(
      /import\s+FeltDefs\s+from\s+["']\.\/FeltDefs\.astro["']/
    );
    expect(menuBar, "MenuBar.astro renders FeltDefs").toMatch(/<FeltDefs\b/);
    expect(menuBar, "MenuBar.astro imports MENUBAR_STITCH_LAYERS").toMatch(
      /import\s*\{[^}]*\bMENUBAR_STITCH_LAYERS\b[^}]*\}\s*from\s*["'][^"']*craft\/chrome\/menubar(?:\.ts)?["']/
    );
    expect(menuBar, "MenuBar.astro maps MENUBAR_STITCH_LAYERS").toMatch(
      /MENUBAR_STITCH_LAYERS\s*\.map\s*\(/
    );
    expect(menuBar, "MenuBar.astro loads the menubar binder").toContain("../scripts/menubar");
    expect(menuBar, "MenuBar.astro renders no inline <pattern>").not.toMatch(/<pattern\b/);
    expect(menuBar, "MenuBar.astro has no is:inline script").not.toMatch(/\bis:inline\b/);
    expect(menuBar, "MenuBar.astro has no inline geometry primitives").not.toMatch(
      /getBoundingClientRect|querySelector|\b(?:dyeShape|loopFor|cusps)\b/
    );

    const menubarScript = read("src/scripts/menubar.ts");
    expect(menubarScript, "menubar binder imports buildMenubarSheetGeometry").toMatch(
      /import\s*\{[^}]*\bbuildMenubarSheetGeometry\b[^}]*\}\s*from\s*["'][^"']*craft\/chrome\/menubar(?:\.ts)?["']/
    );
    expect(menubarScript, "menubar binder does not define buildMenubarSheetGeometry").not.toMatch(
      /(?:function\s+|(?:const|let|var)\s+)buildMenubarSheetGeometry\b/
    );

    const homeContactScript = read("src/scripts/home-contact.ts");
    expect(homeContactScript, "home contact binder imports buildStitchBorderPaths").toMatch(
      /import\s*\{[^}]*\bbuildStitchBorderPaths\b[^}]*\}\s*from\s*["'][^"']*craft\/stitching(?:\/index)?(?:\.ts)?["']/
    );
    expect(homeContactScript, "home contact binder has no local createRng").not.toMatch(
      /function\s+createRng\b/
    );
    expect(homeContactScript, "home contact binder has no sampling geometry").not.toMatch(
      /function\s+sample\b|segs\.push/
    );

    const embroideryGenerator = read("scripts/generate-embroidery.mjs");
    for (const moduleName of ["artwork", "mask", "digitize", "render"]) {
      expect(
        embroideryGenerator,
        `embroidery generator imports craft embroidery ${moduleName}`
      ).toMatch(new RegExp(`from\\s+["'][^"']*craft/embroidery/${moduleName}\\.ts["']`));
    }
    expect(embroideryGenerator, "embroidery generator imports the shared palette").toMatch(
      /from\s+["'][^"']*craft\/embroidery\/palette\.ts["']/
    );
    for (const token of ["ICON_SOURCE", "CONTACT_SOURCE", "matchAll"]) {
      expect(embroideryGenerator, `embroidery generator has no ${token}`).not.toContain(token);
    }
    for (const name of ["createRng", "computeField", "iconMaskSvg", "labelMaskSvg"]) {
      expect(
        embroideryGenerator,
        `embroidery generator has no local ${name} definition`
      ).not.toMatch(new RegExp(`(?:function\\s+|(?:const|let|var)\\s+)${name}\\b`));
    }
    expect(embroideryGenerator, "embroidery generator does not read contact sources").not.toMatch(
      /src\/lib\/contact(?:-icons)?\.ts/
    );

    const leatherGenerator = read("scripts/generate-leather-textures.mjs");
    expect(leatherGenerator, "leather generator imports LEATHER_TEXTURES").toMatch(
      /import\s*\{[^}]*\bLEATHER_TEXTURES\b[^}]*\}\s*from\s*["'][^"']*craft\/textures\/leather\.ts["']/
    );
    expect(leatherGenerator, "leather generator imports renderLeatherTexture").toMatch(
      /import\s*\{[^}]*\brenderLeatherTexture\b[^}]*\}\s*from\s*["'][^"']*craft\/textures\/leather-render\.ts["']/
    );
    for (const name of [
      "createRng",
      "hash2",
      "valueNoise",
      "fbm",
      "worley",
      "stampCrease",
      "renderLeather(?:Texture)?"
    ]) {
      expect(
        leatherGenerator,
        `leather generator has no local ${name} definition`
      ).not.toMatch(new RegExp(`(?:function\\s+|(?:const|let|var)\\s+)${name}\\b`));
    }
    expect(leatherGenerator, "leather generator has no TILE_SEEDS").not.toMatch(/\bTILE_SEEDS\b/);
    expect(leatherGenerator, "leather generator has no hardcoded recipe constants").not.toMatch(
      /\b(?:9\.2|13\.6|3\.85|5\.1)\b|0x(?:a2|e9|cd|69|3f)\b/
    );
    expect(leatherGenerator, "leather generator has no hardcoded texture file names").not.toMatch(
      /leather-card|leather-tile-/
    );
    expect(leatherGenerator, "leather generator delegates encoding to the shared helper").toMatch(
      /from\s+["']\.\/lib\/generate-textures\.mjs["']/
    );
    expect(leatherGenerator, "leather generator stays free of sharp").not.toMatch(
      /from\s+["']sharp["']/
    );

    const textureGenerator = read("scripts/lib/generate-textures.mjs");
    expect(textureGenerator, "shared texture generator imports sharp").toMatch(
      /from\s+["']sharp["']/
    );
    expect(textureGenerator, "shared texture generator encodes WebP").toContain(".webp(");
    expect(textureGenerator, "shared texture generator renders each spec").toContain("render(spec)");
    expect(textureGenerator, "shared texture generator writes each file name").toContain(
      "spec.fileName"
    );
    expect(textureGenerator, "shared texture generator uses manifest dimensions").toContain(
      "spec.recipe.width"
    );
    expect(textureGenerator, "shared texture generator uses manifest quality").toContain(
      "spec.quality"
    );

    const paperGenerator = read("scripts/generate-paper-textures.mjs");
    expect(paperGenerator, "paper generator imports PAPER_TEXTURES").toMatch(
      /import\s*\{[^}]*\bPAPER_TEXTURES\b[^}]*\}\s*from\s*["'][^"']*craft\/textures\/paper\.ts["']/
    );
    expect(paperGenerator, "paper generator imports renderPaperTexture").toMatch(
      /import\s*\{[^}]*\brenderPaperTexture\b[^}]*\}\s*from\s*["'][^"']*craft\/textures\/paper-render\.ts["']/
    );
    expect(paperGenerator, "paper generator delegates encoding to the shared helper").toMatch(
      /from\s+["']\.\/lib\/generate-textures\.mjs["']/
    );
    expect(paperGenerator, "paper generator stays free of sharp").not.toMatch(
      /from\s+["']sharp["']/
    );
    for (const name of [
      "createRng",
      "hash2",
      "periodicValueNoise",
      "periodicFbm",
      "renderPaperTexture"
    ]) {
      expect(paperGenerator, `paper generator has no local ${name} definition`).not.toMatch(
        new RegExp(`(?:function\\s+|(?:const|let|var)\\s+)${name}\\b`)
      );
    }
    expect(paperGenerator, "paper generator has no hardcoded recipe constants").not.toMatch(
      /0\.034|0\.045|180|260|512/
    );
    expect(paperGenerator, "paper generator has no hardcoded texture file names").not.toMatch(
      /paper-grain-/
    );
    expect(read("src/lib/craft/textures/index.ts"), "texture index re-exports paper modules").toMatch(
      /from\s+["']\.\/paper(?:-render)?(?:\.ts)?["']/
    );

    const scannedSources = [...walk(resolve(root, "src")), ...walk(resolve(root, "scripts"))]
      .filter((file) => /\.(?:ts|mjs)$/.test(file))
      .map((file) => ({
        path: relative(root, file),
        source: stripComments(readFileSync(file, "utf8"))
      }));
    expect(scannedSources.length, "scanned source files").toBeGreaterThan(0);
    const rngDefinitionPaths = scannedSources
      .filter(({ source }) => /function\s+createRng\b/.test(source))
      .map(({ path }) => path);
    expect(rngDefinitionPaths, "single createRng implementation").toEqual(["src/lib/rng.ts"]);
    const rngAssignmentPaths = scannedSources
      .filter(({ source }) => /(?:const|let|var)\s+createRng\b\s*=/.test(source))
      .map(({ path }) => path);
    expect(rngAssignmentPaths, "no duplicate createRng assignments").toEqual([]);
    const scriptRngDefinitionPaths = scannedSources
      .filter(
        ({ path, source }) =>
          path.startsWith("scripts/") &&
          /(?:function\s+|(?:const|let|var)\s+)createRng\b/.test(source)
      )
      .map(({ path }) => path);
    expect(scriptRngDefinitionPaths, "no RNG definitions in scripts").toEqual([]);

    const palette = read("src/lib/craft/embroidery/palette.ts");
    expect(palette, "palette exports THREAD_SHEEN_TONES").toMatch(
      /export\s+const\s+THREAD_SHEEN_TONES\b/
    );
    expect(embroideryGenerator, "embroidery generator has no local TONES palette").not.toMatch(
      /const\s+TONES\b/
    );

    const artwork = read("src/lib/craft/embroidery/artwork.ts");
    expect(artwork, "artwork defines LABEL_LAYOUT").toMatch(
      /export\s+const\s+LABEL_LAYOUT\s*=\s*\{/
    );
    const stitchedLabel = read("src/components/StitchedLabel.astro");
    expect(stitchedLabel, "StitchedLabel.astro has no hardcoded label layout").not.toMatch(
      /\b21\b|7\.05|\b7\.4\b/
    );
    const mask = read("src/lib/craft/embroidery/mask.ts");
    expect(mask, "mask builder reads silhouette.x").toMatch(/\bsilhouette\.x\b/);
    expect(mask, "mask builder reads silhouette.y").toMatch(/\bsilhouette\.y\b/);
    expect(mask, "mask builder reads silhouette.fontSize").toMatch(/\bsilhouette\.fontSize\b/);
    expect(mask, "mask builder has no hardcoded LABEL_LAYOUT values").not.toMatch(
      /\b21\b|7\.05|\b7\.4\b/
    );
    const menubarModule = read("src/lib/craft/chrome/menubar.ts");
    expect(menubarModule, "menubar geometry has no DOM globals").not.toMatch(
      /\b(?:document|window|querySelector)\b/
    );

    const craftFiles = walk(resolve(root, "src/lib/craft")).filter((file) => file.endsWith(".ts"));
    expect(craftFiles.length, "craft library modules scanned").toBeGreaterThan(0);
    for (const file of craftFiles) {
      const relativePath = relative(root, file);
      const source = stripComments(readFileSync(file, "utf8"));
      const specifiers = [...source.matchAll(/\b(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map(
        (match) => match[1]
      );
      for (const specifier of specifiers) {
        expect(specifier, `${relativePath} avoids sharp`).not.toBe("sharp");
        expect(specifier, `${relativePath} avoids filesystem/path modules`).not.toMatch(
          /^(?:node:)?(?:fs|path)(?:\/.*)?$/
        );
        expect(specifier, `${relativePath} avoids component imports`).not.toMatch(
          /(?:^|\/)components(?:\/|$)/
        );
      }
    }

    const baseLayout = read("src/layouts/BaseLayout.astro");
    const surfacesImportIndex = baseLayout.search(/import\s+["'][^"']*surfaces\.css["']/);
    const stitchingImportIndex = baseLayout.search(/import\s+["'][^"']*stitching\.css["']/);
    const homeImportIndex = baseLayout.search(/import\s+["'][^"']*home\.css["']/);
    expect(surfacesImportIndex, "BaseLayout imports surfaces.css").toBeGreaterThanOrEqual(0);
    expect(stitchingImportIndex, "BaseLayout imports stitching.css").toBeGreaterThanOrEqual(0);
    expect(homeImportIndex, "BaseLayout imports home.css").toBeGreaterThanOrEqual(0);
    expect(surfacesImportIndex, "surfaces.css loads before home.css").toBeLessThan(
      homeImportIndex
    );
    expect(stitchingImportIndex, "stitching.css loads before home.css").toBeLessThan(
      homeImportIndex
    );

    const surfacesCss = read("src/styles/surfaces.css");
    expect(surfacesCss, "surfaces.css defines .leather-piece").toMatch(
      /\.leather-piece(?![\w-])/
    );
    expect(surfacesCss, "surfaces.css has no .home-contact-card layout").not.toMatch(
      /\.home-contact-card\b/
    );

    const stitchingCss = read("src/styles/stitching.css");
    expect(stitchingCss, "stitching.css defines .stitch-border").toMatch(
      /\.stitch-border(?![\w-])/
    );

    const homeCss = read("src/styles/home.css");
    expect(homeCss, "home.css has no duplicate .leather-piece rules").not.toMatch(
      /\.leather-piece\b/
    );
    expect(homeCss, "home.css has no duplicate .stitch-border layer rules").not.toMatch(
      /\.stitch-border\b/
    );
    expect(homeCss, "home.css keeps the card-specific stitch override").toMatch(
      /\.home-contact-card\s*>\s*\.home-contact-stitch\b/
    );
  });
});
