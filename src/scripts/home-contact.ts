import { buildStitchBorderPaths, type StitchLayerId } from "../lib/craft/stitching";

const round = (n: number) => Math.round(n * 100) / 100;

function drawStitches() {
  const svgs = [...document.querySelectorAll<SVGSVGElement>("[data-stitch]")];
  if (svgs.length === 0) return;

  function build(svg: SVGSVGElement) {
    const host = svg.parentElement;
    if (!host) return;
    const W = host.clientWidth;
    const H = host.clientHeight;
    if (W < 24 || H < 24) return;
    const inset = parseFloat(svg.dataset.inset || "8");
    const seed = parseInt(svg.dataset.seed || "1", 10);
    const hostRadius = parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0;
    const paths = buildStitchBorderPaths({ width: W, height: H, radius: hostRadius, inset, seed });
    if (!paths) return;
    svg.setAttribute("viewBox", `0 0 ${round(W)} ${round(H)}`);
    for (const el of svg.querySelectorAll<SVGPathElement>("[data-stitch-layer]")) {
      const layer = el.dataset.stitchLayer as StitchLayerId;
      el.setAttribute("d", paths[layer] ?? "");
    }
  }

  const run = () => svgs.forEach(build);
  run();
  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const svg = svgs.find((el) => el.parentElement === entry.target);
        if (svg) build(svg);
      }
    });
    svgs.forEach((svg) => svg.parentElement && ro.observe(svg.parentElement));
  } else {
    window.addEventListener("resize", run);
  }
  if (document.fonts?.ready) document.fonts.ready.then(run).catch(() => {});
}

drawStitches();
