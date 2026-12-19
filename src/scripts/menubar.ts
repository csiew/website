import { buildMenubarSheetGeometry } from "../lib/craft/chrome/menubar";

const f = (n: number) => Math.round(n * 10) / 10;

function buildMenubar(header: HTMLElement, svg: SVGSVGElement, band: HTMLElement) {
  const tabs = [...header.querySelectorAll<HTMLElement>(".menubar-tab")];
  const firstTab = tabs[0];
  if (!firstTab) return;
  const clipPath = svg.querySelector("[data-sheet-clip]");
  const activeStitchEls = svg.querySelectorAll(
    "[data-sheet-stitch-active], [data-sheet-stitch-active-shadow], [data-sheet-stitch-active-highlight]"
  );
  const activeDyeEl = svg.querySelector("[data-dye-active]");
  const inactiveDyeEls = [...svg.querySelectorAll<SVGElement>("[data-dye-inactive]")];
  const tabStitchEls = [...svg.querySelectorAll<SVGElement>("[data-sheet-stitch-tab]")];

  const hr = header.getBoundingClientRect();
  const W = hr.width, H = hr.height;
  if (!W || !H) return;
  document.documentElement.style.setProperty("--menubar-height", `${hr.height}px`);
  svg.setAttribute("viewBox", `0 0 ${f(W)} ${f(H)}`);
  const rel = (r: DOMRect) => ({
    left: r.left - hr.left,
    top: r.top - hr.top,
    right: r.right - hr.left,
    bottom: r.bottom - hr.top
  });
  const bandRect = rel(band.getBoundingClientRect());
  const tabsInput = tabs.map((t) => ({
    key: t.dataset.tabKey ?? "",
    ...rel(t.getBoundingClientRect())
  }));
  const radius = parseFloat(getComputedStyle(firstTab).borderTopLeftRadius) || 18;
  const activeKey = tabs.find((t) => t.getAttribute("aria-current") === "page")?.dataset.tabKey ?? null;
  const geometry = buildMenubarSheetGeometry({
    width: W,
    height: H,
    bandTop: bandRect.top,
    bandBottom: bandRect.bottom,
    radius,
    tabs: tabsInput,
    activeKey
  });
  clipPath?.setAttribute("d", geometry.clipPath);
  if (activeDyeEl && geometry.activeDye !== null) activeDyeEl.setAttribute("d", geometry.activeDye);
  for (const el of inactiveDyeEls) {
    const key = el.dataset.dyeInactive ?? "";
    const d = geometry.inactiveDyes[key];
    if (d !== undefined) el.setAttribute("d", d);
  }
  activeStitchEls.forEach((p) => p.setAttribute("d", geometry.activeStitch));
  for (const el of tabStitchEls) {
    const key = el.dataset.sheetStitchTab ?? "";
    el.setAttribute("d", geometry.tabStitches[key] ?? "");
  }
  svg.dataset.ready = "true";
  header.dataset.menubarReady = "true";
}

function initMenubar() {
  const header = document.querySelector<HTMLElement>(".menubar");
  const svg = header?.querySelector<SVGSVGElement>("[data-menubar-sheet]");
  const band = header?.querySelector(".menubar-band");
  if (!header || !svg || !(band instanceof HTMLElement)) return;
  const build = () => buildMenubar(header, svg, band);

  build();
  window.addEventListener("resize", build);
  if (document.fonts?.ready) document.fonts.ready.then(build).catch(() => {});
}

initMenubar();
