export type MenubarTabInput = {
  key: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export type MenubarSheetInput = {
  width: number;
  height: number;
  bandTop: number;
  bandBottom: number;
  radius: number;
  tabs: readonly MenubarTabInput[];
  activeKey: string | null;
};

export type MenubarSheetGeometry = {
  clipPath: string;
  activeDye: string | null;
  inactiveDyes: Record<string, string>;
  activeStitch: string;
  tabStitches: Record<string, string>;
};

export type MenubarStitchKind = "shadow" | "highlight" | "main";
export type MenubarActiveAttribute =
  | "data-sheet-stitch-active-shadow"
  | "data-sheet-stitch-active-highlight"
  | "data-sheet-stitch-active";

export interface MenubarStitchLayer {
  kind: MenubarStitchKind;
  activeAttribute: MenubarActiveAttribute;
  stroke: string;
  strokeOpacity: string;
  transform?: string;
}

export const MENUBAR_STITCH_LAYERS: readonly MenubarStitchLayer[] = [
  {
    kind: "shadow",
    activeAttribute: "data-sheet-stitch-active-shadow",
    stroke: "#000000",
    strokeOpacity: "0.16",
    transform: "translate(0.8 1)"
  },
  {
    kind: "highlight",
    activeAttribute: "data-sheet-stitch-active-highlight",
    stroke: "#ffffff",
    strokeOpacity: "0.18",
    transform: "translate(-0.6 -0.6)"
  },
  {
    kind: "main",
    activeAttribute: "data-sheet-stitch-active",
    stroke: "#2a1c0e",
    strokeOpacity: "0.55"
  }
];

export const MENUBAR_STITCH_WIDTH = "1.6";
export const MENUBAR_STITCH_DASH = "6 5";
export const MENUBAR_FLARE = 22;
export const MENUBAR_LIFT = 20;
export const MENUBAR_STITCH_INSET = 5;

export function buildMenubarSheetGeometry(input: MenubarSheetInput): MenubarSheetGeometry {
  const { width: W, height: H, bandTop, bandBottom, radius: Rc, tabs, activeKey } = input;
  const f = (n: number) => Math.round(n * 10) / 10;
  const FLARE = MENUBAR_FLARE;
  const LIFT = MENUBAR_LIFT;
  const IN = MENUBAR_STITCH_INSET;
  const cusps: { x: number; y: number }[] = [];
  for (let i = 1; i < tabs.length; i++) {
    cusps.push({
      x: ((tabs[i - 1].right + FLARE) + (tabs[i].left - FLARE)) / 2,
      y: bandTop - 6
    });
  }
  const bounds = (i: number) => ({
    lx: i === 0 ? tabs[i].left - FLARE : cusps[i - 1].x,
    ly: i === 0 ? bandTop : cusps[i - 1].y,
    rx: i === tabs.length - 1 ? tabs[i].right + FLARE : cusps[i].x,
    ry: i === tabs.length - 1 ? bandTop : cusps[i].y
  });
  const tabOutline = (t: MenubarTabInput, inset: number) => {
    const iR = Math.max(Rc - inset, 2);
    return ` L${f(t.left + inset)} ${f(t.top + Rc)} A${f(iR)} ${f(iR)} 0 0 1 ${f(t.left + Rc)} ${f(t.top + inset)} L${f(t.right - Rc)} ${f(t.top + inset)} A${f(iR)} ${f(iR)} 0 0 1 ${f(t.right - inset)} ${f(t.top + Rc)} L${f(t.right - inset)} ${f(bandTop - LIFT)}`;
  };

  // One combined silhouette: bar top -> flare -> tab -> flare -> bar.
  let d = `M0 ${f(H)} L0 ${f(bandTop)}`;
  tabs.forEach((t, i) => {
    if (i === 0) {
      d += ` L${f(t.left - FLARE)} ${f(bandTop)} C${f(t.left - FLARE + 10)} ${f(bandTop)} ${f(t.left)} ${f(bandTop - 8)} ${f(t.left)} ${f(bandTop - LIFT)}`;
    } else {
      const c = cusps[i - 1];
      d += ` C${f(c.x + 7)} ${f(c.y)} ${f(t.left)} ${f(bandTop - 8)} ${f(t.left)} ${f(bandTop - LIFT)}`;
    }
    d += ` L${f(t.left)} ${f(t.top + Rc)} A${f(Rc)} ${f(Rc)} 0 0 1 ${f(t.left + Rc)} ${f(t.top)} L${f(t.right - Rc)} ${f(t.top)} A${f(Rc)} ${f(Rc)} 0 0 1 ${f(t.right)} ${f(t.top + Rc)} L${f(t.right)} ${f(bandTop - LIFT)}`;
    if (i < tabs.length - 1) {
      const c = cusps[i];
      d += ` C${f(t.right)} ${f(bandTop - 8)} ${f(c.x - 7)} ${f(c.y)} ${f(c.x)} ${f(c.y)}`;
    } else {
      d += ` C${f(t.right)} ${f(bandTop - 8)} ${f(t.right + 10)} ${f(bandTop)} ${f(t.right + FLARE)} ${f(bandTop)}`;
    }
  });
  d += ` L${f(W)} ${f(bandTop)} L${f(W)} ${f(H)} Z`;

  // Dye regions: active tab continues into the bar; inactive tabs end at the bar top.
  const activeIdx = tabs.findIndex((tab) => tab.key === activeKey);
  const dyeShape = (i: number, skirt: boolean) => {
    const t = tabs[i];
    const { lx, ly, rx, ry } = bounds(i);
    const bot = skirt ? bandBottom : bandTop;
    let dd = `M${f(lx)} ${f(bot)} L${f(lx)} ${f(ly)}`;
    if (i === 0) {
      dd += ` C${f(lx + 10)} ${f(bandTop)} ${f(t.left)} ${f(bandTop - 8)} ${f(t.left)} ${f(bandTop - LIFT)}`;
    } else {
      dd += ` C${f(lx + 7)} ${f(ly)} ${f(t.left)} ${f(bandTop - 8)} ${f(t.left)} ${f(bandTop - LIFT)}`;
    }
    dd += ` L${f(t.left)} ${f(t.top + Rc)} A${f(Rc)} ${f(Rc)} 0 0 1 ${f(t.left + Rc)} ${f(t.top)} L${f(t.right - Rc)} ${f(t.top)} A${f(Rc)} ${f(Rc)} 0 0 1 ${f(t.right)} ${f(t.top + Rc)} L${f(t.right)} ${f(bandTop - LIFT)}`;
    if (i === tabs.length - 1) {
      dd += ` C${f(t.right)} ${f(bandTop - 8)} ${f(rx - 10)} ${f(bandTop)} ${f(rx)} ${f(bandTop)}`;
    } else {
      dd += ` C${f(t.right)} ${f(bandTop - 8)} ${f(rx - 7)} ${f(ry)} ${f(rx)} ${f(ry)}`;
    }
    dd += ` L${f(rx)} ${f(bot)} Z`;
    return dd;
  };

  const activeDye = activeIdx >= 0 ? dyeShape(activeIdx, true) : null;
  const inactiveDyes: Record<string, string> = {};
  tabs.forEach((tab, i) => {
    if (i === activeIdx) return;
    inactiveDyes[tab.key] = dyeShape(i, false);
  });

  // Stitching for the active piece (active tab + bar as one), or the bar alone.
  let activeStitch: string;
  if (activeIdx < 0) {
    activeStitch = `M${IN} ${f(H - IN)} L${IN} ${f(bandTop + IN)} L${f(W - IN)} ${f(bandTop + IN)} L${f(W - IN)} ${f(H - IN)} Z`;
  } else {
    const t = tabs[activeIdx];
    const lx = activeIdx === 0 ? t.left - FLARE + IN : cusps[activeIdx - 1].x;
    const rx = activeIdx === tabs.length - 1 ? t.right + FLARE - IN : cusps[activeIdx].x;
    let s = `M${IN} ${f(H - IN)} L${IN} ${f(bandTop + IN)} L${f(lx)} ${f(bandTop + IN)}`;
    if (activeIdx === 0) {
      s += ` C${f(lx + 8)} ${f(bandTop + IN)} ${f(t.left + IN)} ${f(bandTop - 9)} ${f(t.left + IN)} ${f(bandTop - LIFT)}`;
    } else {
      s += ` C${f(lx + 7)} ${f(bandTop + IN)} ${f(t.left + IN)} ${f(bandTop - 9)} ${f(t.left + IN)} ${f(bandTop - LIFT)}`;
    }
    s += tabOutline(t, IN);
    if (activeIdx === tabs.length - 1) {
      s += ` C${f(t.right - IN)} ${f(bandTop - 9)} ${f(rx - 8)} ${f(bandTop + IN)} ${f(rx)} ${f(bandTop + IN)}`;
    } else {
      s += ` C${f(t.right - IN)} ${f(bandTop - 9)} ${f(rx - 7)} ${f(bandTop + IN)} ${f(rx)} ${f(bandTop + IN)}`;
    }
    s += ` L${f(W - IN)} ${f(bandTop + IN)} L${f(W - IN)} ${f(H - IN)} Z`;
    activeStitch = s;
  }

  // Closed stitch loop per tab (its own piece).
  const loopFor = (i: number) => {
    const t = tabs[i];
    const { lx, ly, rx, ry } = bounds(i);
    const lxI = i === 0 ? t.left - FLARE + IN : lx;
    const lyI = i === 0 ? bandTop - IN : ly + IN;
    const rxI = i === tabs.length - 1 ? t.right + FLARE - IN : rx;
    const ryI = i === tabs.length - 1 ? bandTop - IN : ry + IN;
    const iR = Math.max(Rc - IN, 2);
    let s = `M${f(lxI)} ${f(lyI)}`;
    if (i > 0) s += ` L${f(lxI)} ${f(bandTop - IN)}`;
    s += ` L${f(rxI)} ${f(bandTop - IN)}`;
    if (i < tabs.length - 1) s += ` L${f(rxI)} ${f(ryI)}`;
    if (i === tabs.length - 1) {
      s += ` C${f(rxI - 3)} ${f(bandTop - IN)} ${f(t.right - IN)} ${f(bandTop - 9)} ${f(t.right - IN)} ${f(bandTop - LIFT)}`;
    } else {
      s += ` C${f(rxI - 7)} ${f(ryI)} ${f(t.right - IN)} ${f(bandTop - 9)} ${f(t.right - IN)} ${f(bandTop - LIFT)}`;
    }
    s += ` L${f(t.right - IN)} ${f(t.top + Rc)} A${f(iR)} ${f(iR)} 0 0 0 ${f(t.right - Rc)} ${f(t.top + IN)} L${f(t.left + Rc)} ${f(t.top + IN)} A${f(iR)} ${f(iR)} 0 0 0 ${f(t.left + IN)} ${f(t.top + Rc)} L${f(t.left + IN)} ${f(bandTop - LIFT)}`;
    if (i === 0) {
      s += ` C${f(t.left + IN)} ${f(bandTop - 9)} ${f(lxI + 8)} ${f(bandTop - IN)} ${f(lxI)} ${f(bandTop - IN)}`;
    } else {
      s += ` C${f(t.left + IN)} ${f(bandTop - 9)} ${f(lxI + 7)} ${f(lyI)} ${f(lxI)} ${f(lyI)}`;
    }
    s += " Z";
    return s;
  };

  const tabStitches: Record<string, string> = {};
  tabs.forEach((tab, i) => {
    tabStitches[tab.key] = loopFor(i);
  });

  return { clipPath: d, activeDye, inactiveDyes, activeStitch, tabStitches };
}
