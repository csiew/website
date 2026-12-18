import { createDeskScene, type DeskSceneController } from "./desk/scene";
import type { PageInfo, SectionKey, SheetProjection, StickyTone, ThemeName } from "./desk/types";

const SHEET_IDS: SectionKey[] = ["home", "posts", "projects"];
const SHEET_NAMES: Record<SectionKey, string> = {
  home: "Home",
  posts: "Posts",
  projects: "Projects"
};
const ASSET_EXTENSION = /\.(?:xml|txt|pdf|png|jpe?g|gif|webp|svg|ico|zip|json|mp4|webm|mp3)$/i;

function normalizePath(pathname: string) {
  if (!pathname || pathname === "/") return "/";
  return pathname.replace(/\/+$/, "") || "/";
}

function isSectionKey(value: string | null | undefined): value is SectionKey {
  return value === "home" || value === "posts" || value === "projects";
}

function stickyClasses(label: string) {
  const length = label.length;
  if (length > 26) return ["is-tiny"];
  if (length > 16) return ["is-small"];
  if (length > 9) return ["is-medium"];
  return [];
}

async function waitForFonts() {
  const loads = [
    document.fonts.load('400 40px "Permanent Marker"'),
    document.fonts.load('600 40px "Newsreader"'),
    document.fonts.load('italic 400 30px "Newsreader"'),
    document.fonts.load('500 20px "JetBrains Mono"'),
    document.fonts.load('600 20px "Inter"')
  ];

  try {
    await Promise.race([
      Promise.all(loads),
      new Promise((resolve) => window.setTimeout(resolve, 1400))
    ]);
    await document.fonts.ready;
  } catch {
    // Canvas text still renders with the fallback stack if a font refuses to load.
  }
}

function extractHomeHtml(homeHtml: string) {
  const doc = new DOMParser().parseFromString(homeHtml, "text/html");
  return doc.querySelector(".about")?.outerHTML ?? "";
}

function toneFor(info: PageInfo, isHome: boolean, label: string): StickyTone {
  if (isHome) return "home";
  if (label === "404" || info.path === "/404" || info.path === "/404.html") return "404";
  if (info.path.startsWith("/tags/")) return "tags";
  if (info.sheetSection === "posts") return "posts";
  if (info.sheetSection === "projects") return "projects";
  return "home";
}

export function initDesk() {
  const stage = document.querySelector<HTMLElement>("[data-desk]");
  const canvas = document.querySelector<HTMLCanvasElement>("[data-desk-canvas]");
  const hotspotLayer = document.querySelector<HTMLElement>("[data-desk-hotspots]");
  const sheetLayer = document.querySelector<HTMLElement>("[data-desk-sheet-layer]");
  const tabsNav = document.querySelector<HTMLElement>("[data-desk-tabs]");
  const indexAside = document.querySelector<HTMLElement>("[data-desk-index]");
  const indexBody = document.querySelector<HTMLElement>("[data-desk-index-body]");
  const source = document.querySelector<HTMLElement>("[data-page-source]");

  if (!stage || !canvas || !hotspotLayer || !sheetLayer || !tabsNav || !indexAside || !indexBody || !source) {
    document.documentElement.classList.remove("js");
    return;
  }

  const stageEl: HTMLElement = stage;
  const canvasEl: HTMLCanvasElement = canvas;
  const hotspotLayerEl: HTMLElement = hotspotLayer;
  const sheetLayerEl: HTMLElement = sheetLayer;
  const tabsNavEl: HTMLElement = tabsNav;
  const indexAsideEl: HTMLElement = indexAside;
  const indexBodyEl: HTMLElement = indexBody;
  const sourceEl: HTMLElement = source;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------ Page data ------------------------------ */

  function readSourceInfo(): PageInfo {
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]')?.content ?? "";
    const canonicalHref = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? "";
    const sectionValue = sourceEl.dataset.sheetSection ?? "";
    return {
      path: normalizePath(location.pathname),
      documentTitle: document.title,
      description,
      canonicalHref,
      html: sourceEl.innerHTML,
      sheetLabel: sourceEl.dataset.sheetLabel || "page",
      sheetSection: isSectionKey(sectionValue) ? sectionValue : null
    };
  }

  function parsePage(html: string, fallbackPath: string): PageInfo | null {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const sourceNode = doc.querySelector<HTMLElement>("[data-page-source]");
    if (!sourceNode) return null;

    const sectionValue = sourceNode.dataset.sheetSection ?? "";
    return {
      path: normalizePath(sourceNode.dataset.route || fallbackPath),
      documentTitle: doc.title,
      description: doc.querySelector<HTMLMetaElement>('meta[name="description"]')?.getAttribute("content") ?? "",
      canonicalHref: doc.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.getAttribute("href") ?? "",
      html: sourceNode.innerHTML,
      sheetLabel: sourceNode.dataset.sheetLabel || "page",
      sheetSection: isSectionKey(sectionValue) ? sectionValue : null
    };
  }

  const initialPath = normalizePath(location.pathname);
  let loadedInfo = readSourceInfo();
  if (initialPath === "/") {
    loadedInfo = { ...loadedInfo, sheetLabel: "home", sheetSection: "home" };
  }

  const resolvedPages = new Map<string, PageInfo>();
  const pendingPages = new Map<string, Promise<PageInfo>>();
  if (initialPath === "/" || loadedInfo.sheetSection !== null) {
    resolvedPages.set(initialPath, loadedInfo);
  }

  function fetchPage(pathname: string): Promise<PageInfo> {
    const path = normalizePath(pathname);
    const cached = resolvedPages.get(path);
    if (cached) return Promise.resolve(cached);

    const pending = pendingPages.get(path);
    if (pending) return pending;

    const request = fetch(path, {
      headers: { Accept: "text/html" },
      credentials: "same-origin"
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const html = await response.text();
        const info = parsePage(html, path);
        if (!info) throw new Error("Not a desk page");
        resolvedPages.set(path, info);
        return info;
      })
      .finally(() => {
        pendingPages.delete(path);
      });

    pendingPages.set(path, request);
    return request;
  }

  /* ------------------------------ State ---------------------------------- */

  let scene: DeskSceneController | null = null;
  let localHome = initialPath === "/";
  let activeOverlaySection: SectionKey | null = localHome ? "home" : loadedInfo.sheetSection;
  let currentSheetEl: HTMLElement | null = null;
  let overlaySwapTimer: number | null = null;
  let nudgeTimer: number | null = null;
  let actionToken = 0;

  const hotspotButtons: Partial<Record<SectionKey, HTMLButtonElement>> = {};
  const tabButtons: Partial<Record<SectionKey, HTMLButtonElement>> = {};

  /* ------------------------- Index card / outline ------------------------ */

  function syncIndexCard() {
    const outline = sourceEl.querySelector(".outline");
    if (outline) {
      if (outline.parentElement !== indexBodyEl) {
        indexBodyEl.replaceChildren(outline);
      }
      indexAsideEl.hidden = false;
    } else {
      indexAsideEl.hidden = true;
      indexBodyEl.replaceChildren();
    }
  }

  function writeSource(info: PageInfo) {
    sourceEl.innerHTML = info.html;
    sourceEl.dataset.route = info.path;
    sourceEl.dataset.sheetLabel = info.sheetLabel;
    sourceEl.dataset.sheetSection = info.sheetSection ?? "";
    syncIndexCard();
  }

  function updateDocument(info: PageInfo) {
    document.title = info.documentTitle;
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (description) description.content = info.description;
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical && info.canonicalHref) canonical.href = info.canonicalHref;

    const ogTitle = document.querySelector<HTMLMetaElement>('meta[property="og:title"]');
    if (ogTitle) ogTitle.content = info.documentTitle;
    const ogDescription = document.querySelector<HTMLMetaElement>('meta[property="og:description"]');
    if (ogDescription) ogDescription.content = info.description;
    const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrl && info.canonicalHref) ogUrl.content = info.canonicalHref;
  }

  /* ------------------------------ Tabs ----------------------------------- */

  function buildTabs() {
    tabsNavEl.replaceChildren();

    for (const id of SHEET_IDS) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "desk-tab";
      button.dataset.deskTab = id;
      button.dataset.tone = id;
      button.textContent = id;
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        handleSheetRequest(id);
      });
      tabButtons[id] = button;
      tabsNavEl.append(button);
    }

    tabsNavEl.hidden = false;
  }

  function updateTabs() {
    for (const id of SHEET_IDS) {
      const button = tabButtons[id];
      if (!button) continue;
      if (activeOverlaySection === id) {
        button.setAttribute("aria-current", "page");
      } else {
        button.removeAttribute("aria-current");
      }
    }
  }

  /* ---------------------------- Hotspots --------------------------------- */

  function buildHotspots() {
    hotspotLayerEl.replaceChildren();

    for (const id of SHEET_IDS) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "sheet-hotspot";
      button.dataset.sheetHotspot = id;
      button.dataset.sheetLabel = id;
      button.setAttribute("aria-label", `Open the ${SHEET_NAMES[id]} page`);
      button.hidden = true;

      button.addEventListener("click", (event) => {
        event.stopPropagation();
        handleSheetRequest(id);
      });
      button.addEventListener("pointerenter", () => {
        if (activeOverlaySection !== id) scene?.setHover(id);
      });
      button.addEventListener("pointerleave", () => {
        scene?.setHover(null);
      });
      button.addEventListener("focus", () => {
        if (activeOverlaySection !== id) scene?.setHover(id);
      });
      button.addEventListener("blur", () => {
        scene?.setHover(null);
      });

      hotspotButtons[id] = button;
      hotspotLayerEl.append(button);
    }
  }

  function updateHotspots(projections: SheetProjection[]) {
    for (const projection of projections) {
      const button = hotspotButtons[projection.id];
      if (!button) continue;

      const hiddenForOverlay = activeOverlaySection === projection.id;
      const visible = projection.visible && !hiddenForOverlay;

      if (!visible) {
        button.hidden = true;
        button.dataset.hotspotVisible = "false";
        button.tabIndex = -1;
        continue;
      }

      button.hidden = false;
      button.tabIndex = 0;
      button.dataset.hotspotVisible = "true";
      button.style.width = `${projection.width.toFixed(2)}px`;
      button.style.height = `${projection.height.toFixed(2)}px`;
      const left = projection.x - projection.width / 2;
      const top = projection.y - projection.height / 2;
      button.style.transform = `translate3d(${left.toFixed(2)}px, ${top.toFixed(2)}px, 0) rotate(${projection.rotation.toFixed(4)}rad)`;
    }
  }

  /* ------------------------- Overlay sheet DOM --------------------------- */

  function applySticky(el: HTMLElement, label: string, tone: StickyTone) {
    el.textContent = label;
    el.dataset.tone = tone;
    el.classList.remove("is-medium", "is-small", "is-tiny");
    for (const cls of stickyClasses(label)) el.classList.add(cls);
  }

  function createOverlaySheet(info: PageInfo, isHome: boolean, label: string, tone: StickyTone, entering: boolean) {
    const sheet = document.createElement("section");
    sheet.className = "sheet";
    sheet.dataset.sheet = "";
    if (entering) sheet.classList.add("is-entering");

    const paper = document.createElement("article");
    paper.className = "sheet-paper";
    paper.dataset.sheetPaper = "";
    paper.tabIndex = -1;
    paper.setAttribute("aria-label", `${label} page`);

    const sticky = document.createElement("div");
    sticky.className = "sheet-sticky";
    sticky.dataset.sheetSticky = "";
    sticky.setAttribute("aria-hidden", "true");
    applySticky(sticky, label, tone);

    const scroll = document.createElement("div");
    scroll.className = "sheet-scroll";
    scroll.dataset.sheetScroll = "";
    scroll.tabIndex = 0;
    scroll.setAttribute("role", "region");
    scroll.setAttribute("aria-label", `${label} page content`);

    const content = document.createElement("div");
    content.className = "sheet-content";
    content.dataset.sheetContent = "";
    content.innerHTML = isHome ? extractHomeHtml(info.html) : info.html;
    scroll.append(content);

    const fold = document.createElement("button");
    fold.type = "button";
    fold.className = "sheet-fold";
    fold.dataset.sheetClose = "";
    fold.setAttribute("aria-label", "Fold the corner and return to the desk");
    fold.title = "Fold the corner to leave";

    paper.append(sticky, scroll, fold);
    sheet.append(paper);
    return sheet;
  }

  function updateOverlayContent(info: PageInfo, isHome: boolean, label: string, tone: StickyTone, animate: boolean) {
    const sheet = currentSheetEl;
    if (!sheet) return;

    const sticky = sheet.querySelector<HTMLElement>("[data-sheet-sticky]");
    const content = sheet.querySelector<HTMLElement>("[data-sheet-content]");
    const scroller = sheet.querySelector<HTMLElement>("[data-sheet-scroll]");
    const paper = sheet.querySelector<HTMLElement>("[data-sheet-paper]");

    if (sticky) applySticky(sticky, label, tone);
    if (content) content.innerHTML = isHome ? extractHomeHtml(info.html) : info.html;
    if (scroller) {
      scroller.scrollTop = 0;
      scroller.setAttribute("aria-label", `${label} page content`);
    }
    paper?.setAttribute("aria-label", `${label} page`);

    sheet.classList.remove("is-swapping", "is-nudging");
    if (animate && !reducedMotion) {
      void sheet.offsetWidth;
      sheet.classList.add("is-swapping");
      if (overlaySwapTimer !== null) window.clearTimeout(overlaySwapTimer);
      overlaySwapTimer = window.setTimeout(() => {
        overlaySwapTimer = null;
        sheet.classList.remove("is-swapping");
      }, 330);
    }
  }

  function nudgeSheet() {
    if (!currentSheetEl) return;
    currentSheetEl.classList.remove("is-nudging");
    void currentSheetEl.offsetWidth;
    currentSheetEl.classList.add("is-nudging");
    if (nudgeTimer !== null) window.clearTimeout(nudgeTimer);
    nudgeTimer = window.setTimeout(() => {
      nudgeTimer = null;
      currentSheetEl?.classList.remove("is-nudging");
    }, 380);
  }

  function scrollSheetTop(hash?: string) {
    const sheet = currentSheetEl;
    const scroller = sheet?.querySelector<HTMLElement>("[data-sheet-scroll]");
    if (!sheet || !scroller) return;

    if (hash && hash.length > 1) {
      const id = decodeURIComponent(hash.slice(1));
      const target = document.getElementById(id);
      if (target && sheet.contains(target)) {
        target.scrollIntoView({ block: "start" });
        return;
      }
    }

    scroller.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
  }

  function focusSheetPaper() {
    const paper = currentSheetEl?.querySelector<HTMLElement>("[data-sheet-paper]");
    if (paper) paper.focus({ preventScroll: true });
  }

  /* ------------------------------ Rendering ------------------------------ */

  function applyHome(info: PageInfo, options: { animate: boolean; focus: boolean }) {
    loadedInfo = info;
    localHome = true;
    activeOverlaySection = "home";

    writeSource(info);
    updateDocument(info);
    updateOverlayContent(info, true, "home", "home", options.animate);
    stageEl.dataset.mode = "home";
    updateTabs();
    scene?.setActiveSection("home", { animate: options.animate });
    scene?.setHover(null);

    if (options.focus) focusSheetPaper();
  }

  function applyRoute(info: PageInfo, options: { animate: boolean; focus: boolean }) {
    const label = info.sheetLabel || "page";
    const tone = toneFor(info, false, label);

    loadedInfo = info;
    localHome = false;
    activeOverlaySection = info.sheetSection;

    writeSource(info);
    updateDocument(info);
    updateOverlayContent(info, false, label, tone, options.animate);
    stageEl.dataset.mode = "page";
    updateTabs();
    scene?.setActiveSection(info.sheetSection ?? "home", { animate: options.animate });
    scene?.setHover(null);

    if (options.focus) focusSheetPaper();
  }

  /* ------------------------------ Navigation ----------------------------- */

  async function goHomeFlow(options: {
    historyMode: "push" | "replace" | "none";
    token?: number;
    focus?: boolean;
    animate?: boolean;
    force?: boolean;
  }) {
    const token = options.token ?? ++actionToken;
    const atRoot = normalizePath(location.pathname) === "/";

    if (!options.force && atRoot && localHome) {
      scrollSheetTop();
      return;
    }

    let homeInfo: PageInfo;
    if (loadedInfo.path === "/" && loadedInfo.sheetSection === "home") {
      homeInfo = loadedInfo;
    } else {
      try {
        homeInfo = await fetchPage("/");
      } catch {
        if (token === actionToken) location.assign("/");
        return;
      }
    }

    if (token !== actionToken) return;

    if (options.historyMode === "push" && !atRoot) {
      history.pushState({ desk: true, sheet: "home" }, "", "/");
    } else if (options.historyMode === "replace" || (options.historyMode === "push" && atRoot)) {
      history.replaceState({ ...(history.state ?? {}), desk: true, sheet: "home" }, "", "/");
    }

    applyHome(homeInfo, { animate: options.animate ?? true, focus: options.focus !== false });
  }

  async function navigateToPath(rawPath: string, options: {
    push?: boolean;
    focus?: boolean;
    search?: string;
    hash?: string;
    token?: number;
    fromPop?: boolean;
  } = {}) {
    const path = normalizePath(rawPath);
    const token = options.token ?? ++actionToken;

    if (path === "/") {
      await goHomeFlow({
        historyMode: options.fromPop || options.push === false ? "none" : "push",
        token,
        focus: options.focus,
        animate: true,
        force: options.fromPop === true
      });
      return;
    }

    if (!options.fromPop && !localHome && normalizePath(location.pathname) === path) {
      scrollSheetTop(options.hash);
      return;
    }

    let info: PageInfo;
    try {
      info = await fetchPage(path);
    } catch {
      if (token === actionToken) {
        location.assign(`${path}${options.search ?? ""}${options.hash ?? ""}`);
      }
      return;
    }

    if (token !== actionToken) return;

    if (options.push !== false) {
      history.pushState({ desk: true, sheet: null }, "", `${path}${options.search ?? ""}${options.hash ?? ""}`);
    }

    applyRoute(info, { animate: true, focus: options.focus !== false });
    scrollSheetTop(options.hash);
  }

  function handleSheetRequest(id: SectionKey) {
    if (id === "home") {
      const atRoot = normalizePath(location.pathname) === "/";
      if (atRoot && localHome) {
        scrollSheetTop();
        return;
      }
      void goHomeFlow({ historyMode: atRoot ? "replace" : "push", focus: true, animate: true });
      return;
    }

    void navigateToPath(id === "posts" ? "/posts" : "/projects", { push: true, focus: true });
  }

  /* ------------------------------ Events --------------------------------- */

  let canvasHover: SectionKey | null = null;

  function handleStagePointerMove(event: PointerEvent) {
    if (event.pointerType && event.pointerType !== "mouse") return;

    if (event.target !== canvasEl) {
      if (canvasHover) {
        canvasHover = null;
        canvasEl.style.cursor = "";
        scene?.setHover(null);
      }
      return;
    }

    const picked = scene?.pickSheet(event.clientX, event.clientY) ?? null;
    if (picked === canvasHover) return;

    canvasHover = picked;
    canvasEl.style.cursor = picked ? "pointer" : "";
    if (picked && activeOverlaySection !== picked) {
      scene?.setHover(picked);
    } else {
      scene?.setHover(null);
    }
  }

  function handleStagePointerLeave() {
    if (!canvasHover) return;
    canvasHover = null;
    canvasEl.style.cursor = "";
    scene?.setHover(null);
  }

  function handleStageClick(event: MouseEvent) {
    const target = event.target;
    if (!(target instanceof Element)) return;

    if (target.closest("[data-sheet-close]")) {
      event.preventDefault();
      if (localHome) {
        nudgeSheet();
      } else {
        void goHomeFlow({ historyMode: "replace", focus: true, animate: true });
      }
      return;
    }

    if (
      target.closest("[data-sheet-paper]") ||
      target.closest("[data-sheet-hotspot]") ||
      target.closest("[data-desk-tab]") ||
      target.closest("[data-desk-index]")
    ) {
      return;
    }

    // Sticky notes overhang their paper, so fall back to a raycast for clicks
    // that land on the canvas just outside a hotspot.
    if (target === canvasEl && scene) {
      const picked = scene.pickSheet(event.clientX, event.clientY);
      if (picked) {
        handleSheetRequest(picked);
        return;
      }
    }

    if (localHome) {
      // The home page is already in the middle of the desk; a little wiggle
      // acknowledges the click without sending the visitor anywhere.
      nudgeSheet();
      return;
    }

    // A click on the desk outside the current page folds it away and brings
    // the home page back to the middle.
    void goHomeFlow({ historyMode: "replace", focus: false, animate: true });
  }

  function handleDocumentClick(event: MouseEvent) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }

    const target = event.target;
    if (!(target instanceof Element)) return;
    const anchor = target.closest<HTMLAnchorElement>("a[href]");
    if (!anchor) return;
    if (anchor.target && anchor.target !== "_self") return;
    if (anchor.hasAttribute("download")) return;

    const rawHref = anchor.getAttribute("href");
    if (!rawHref || rawHref.startsWith("#")) return;

    let url: URL;
    try {
      url = new URL(anchor.href, location.href);
    } catch {
      return;
    }

    if (url.origin !== location.origin) return;
    if (url.protocol !== "http:" && url.protocol !== "https:") return;
    if (ASSET_EXTENSION.test(url.pathname)) return;
    if (url.pathname.startsWith("/content/") || url.pathname.startsWith("/fonts/")) return;

    event.preventDefault();
    const path = normalizePath(url.pathname);
    void navigateToPath(path, {
      push: true,
      focus: true,
      search: url.search,
      hash: url.hash
    });
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== "Escape") return;
    if (localHome) {
      nudgeSheet();
      return;
    }
    event.preventDefault();
    void goHomeFlow({ historyMode: "replace", focus: true, animate: true });
  }

  function handlePopState() {
    const token = ++actionToken;
    const path = normalizePath(location.pathname);

    if (path === "/") {
      void goHomeFlow({ historyMode: "none", focus: false, token, animate: true, force: true });
      return;
    }

    void navigateToPath(path, {
      push: false,
      focus: false,
      token,
      fromPop: true,
      hash: location.hash,
      search: location.search
    });
  }

  function handleThemeChange(event: Event) {
    const theme: ThemeName = (event as CustomEvent<{ theme?: string }>).detail?.theme === "dark" ? "dark" : "light";
    scene?.setTheme(theme);
  }

  /* ------------------------------- Boot ---------------------------------- */

  if (localHome) {
    history.replaceState({ ...(history.state ?? {}), desk: true, sheet: "home" }, "", location.href);
  }

  buildTabs();
  buildHotspots();

  const initialLabel = localHome ? "home" : (loadedInfo.sheetLabel || "page");
  const initialTone = toneFor(loadedInfo, localHome, initialLabel);
  const initialSheet = createOverlaySheet(loadedInfo, localHome, initialLabel, initialTone, false);
  sheetLayerEl.replaceChildren(initialSheet);
  currentSheetEl = initialSheet;
  stageEl.dataset.mode = localHome ? "home" : "page";
  updateTabs();

  async function boot() {
    await waitForFonts();

    const theme: ThemeName = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    const initialSceneSection: SectionKey = activeOverlaySection ?? "home";

    try {
      scene = createDeskScene({
        canvas: canvasEl,
        stage: stageEl,
        theme,
        activeSection: initialSceneSection,
        reducedMotion,
        onFrame: updateHotspots
      });
    } catch (error) {
      console.warn("The 3D desk could not start; showing the plain page instead.", error);
      scene = null;
      sheetLayerEl.replaceChildren();
      currentSheetEl = null;
      document.documentElement.classList.remove("js");
      return;
    }

    syncIndexCard();
    stageEl.dataset.ready = "true";

    if (location.hash) {
      scrollSheetTop(location.hash);
    }

    window.addEventListener("themechange", handleThemeChange);
    window.addEventListener("popstate", handlePopState);
    document.addEventListener("click", handleDocumentClick);
    document.addEventListener("keydown", handleKeyDown);
    stageEl.addEventListener("click", handleStageClick);
    stageEl.addEventListener("pointermove", handleStagePointerMove, { passive: true });
    stageEl.addEventListener("pointerleave", handleStagePointerLeave);
  }

  void boot();
}

initDesk();
