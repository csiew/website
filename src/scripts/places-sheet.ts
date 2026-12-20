import {
  clampPlaceSheetOffset,
  computePlaceSheetGeometry,
  computePlaceSheetViewport,
  DESKTOP_MEDIA_QUERY,
  isPlaceSheetSnapExpanded,
  nextDistinctPlaceSheetSnap,
  resolvePlaceSheetSnap,
  SHEET_DRAG_CLICK_THRESHOLD_PX,
  SHEET_EDGE_PX,
  SHEET_PEEK_PX,
  SHEET_TOP_GAP_PX,
  type PlaceSheetGeometry,
  type PlaceSheetSnap,
} from "../lib/places-sheet";

export type PlacesSheetElements = {
  sidebar: HTMLElement;
  handle: HTMLButtonElement;
  body: HTMLElement;
  header: HTMLElement | null;
};

export type PlacesSheetCallbacks = {
  onSnapChange?: (snap: PlaceSheetSnap) => void;
  onLayoutChange?: () => void;
  onSheetModeChange?: (active: boolean) => void;
};

export type PlacesSheetOptions = {
  initialSnap?: PlaceSheetSnap;
};

export type PlacesSheet = {
  start: () => void;
  setSnap: (snap: PlaceSheetSnap, options?: { animate?: boolean }) => void;
  isActive: () => boolean;
  mapPaddingBottom: () => number;
  setCallbacks: (callbacks: PlacesSheetCallbacks) => void;
};

const SNAP_LABELS: Record<PlaceSheetSnap, string> = {
  peek: "Show places list",
  half: "Expand places list",
  full: "Collapse places list",
};

const SHEET_STYLE_PROPERTIES = [
  "--places-sheet-edge",
  "--places-sheet-peek",
  "--places-sheet-layout-shift",
  "--places-sheet-visible-height",
];

const DRAG_SAMPLE_WINDOW_MS = 100;

type DragSample = { y: number; time: number };

type DragState = {
  pointerId: number;
  startY: number;
  startOffset: number;
  offset: number;
  maxDistance: number;
  samples: DragSample[];
};

function emptyGeometry(): PlaceSheetGeometry {
  return computePlaceSheetGeometry({
    viewportHeight: 0,
    headerBottom: 0,
    topGap: SHEET_TOP_GAP_PX,
    bottomInset: SHEET_EDGE_PX,
    peekHeight: SHEET_PEEK_PX,
  });
}

export function createPlacesSheet(
  elements: PlacesSheetElements,
  options: PlacesSheetOptions = {}
): PlacesSheet {
  const { sidebar, handle, body, header } = elements;
  const desktopQuery = window.matchMedia(DESKTOP_MEDIA_QUERY);

  let started = false;
  let active = false;
  let currentSnap: PlaceSheetSnap = options.initialSnap ?? "half";
  let geometry: PlaceSheetGeometry = emptyGeometry();
  let baseBottomGap = SHEET_EDGE_PX;
  let layoutShift = 0;
  let callbacks: PlacesSheetCallbacks = {};
  let animationFrame: number | null = null;
  let drag: DragState | null = null;
  let suppressClickUntil = 0;

  function writeSheetOffset(offset: number): void {
    const visibleHeight = Math.max(0, geometry.fullHeight - offset);
    sidebar.style.setProperty("--places-sheet-visible-height", `${visibleHeight}px`);
  }

  function writeOffset(snap: PlaceSheetSnap, animate: boolean): void {
    const wasAnimated = sidebar.dataset.sheetAnimated === "true";
    const suppressTransition = !animate && wasAnimated;
    if (suppressTransition) {
      sidebar.dataset.sheetAnimated = "false";
    }
    writeSheetOffset(geometry.offset[snap]);
    if (suppressTransition) {
      // Force a style recalc so the jump does not transition when re-enabled.
      void sidebar.offsetWidth;
      sidebar.dataset.sheetAnimated = "true";
    }
  }

  function updateAria(snap: PlaceSheetSnap): void {
    const expanded = isPlaceSheetSnapExpanded(snap, geometry);
    handle.setAttribute("aria-expanded", String(expanded));
    handle.setAttribute(
      "aria-label",
      expanded ? SNAP_LABELS[snap] : SNAP_LABELS.peek
    );
    if (expanded) {
      body.inert = false;
      body.removeAttribute("aria-hidden");
      return;
    }
    if (body.contains(document.activeElement)) {
      handle.focus();
    }
    body.inert = true;
    body.setAttribute("aria-hidden", "true");
  }

  function applySnapState(
    snap: PlaceSheetSnap,
    state: { animate: boolean; notify: boolean }
  ): void {
    currentSnap = snap;
    sidebar.dataset.sheetSnap = snap;
    writeOffset(snap, state.animate);
    updateAria(snap);
    if (state.notify) {
      callbacks.onSnapChange?.(snap);
    }
  }

  function currentVisualOffset(fallback: number): number {
    const height = sidebar.getBoundingClientRect().height;
    if (!Number.isFinite(height) || height <= 0) return fallback;
    return clampPlaceSheetOffset(geometry.fullHeight - height, geometry);
  }

  function recomputeGeometry(options: { notify?: boolean } = {}): void {
    if (!active) return;
    const visualViewport = window.visualViewport;
    const headerRect = header?.getBoundingClientRect();
    const viewport = computePlaceSheetViewport({
      layoutHeight: window.innerHeight,
      visualHeight: visualViewport?.height ?? window.innerHeight,
      visualOffsetTop: visualViewport?.offsetTop ?? 0,
      headerBottom: headerRect?.bottom ?? 0,
    });

    // Read the resolved fixed bottom gap (edge + safe area) without layout shift.
    sidebar.style.setProperty("--places-sheet-layout-shift", "0px");
    const resolvedBottom = Number.parseFloat(window.getComputedStyle(sidebar).bottom);
    baseBottomGap = Number.isFinite(resolvedBottom) ? resolvedBottom : SHEET_EDGE_PX;
    sidebar.style.setProperty("--places-sheet-layout-shift", `${viewport.layoutShift}px`);
    layoutShift = viewport.layoutShift;

    geometry = computePlaceSheetGeometry({
      viewportHeight: viewport.viewportHeight,
      headerBottom: viewport.headerBottom,
      topGap: SHEET_TOP_GAP_PX,
      bottomInset: baseBottomGap,
      peekHeight: SHEET_PEEK_PX,
    });
    writeOffset(currentSnap, false);
    updateAria(currentSnap);
    if (options.notify) {
      callbacks.onLayoutChange?.();
    }
  }

  function clearDrag(): void {
    if (!drag) return;
    const pointerId = drag.pointerId;
    drag = null;
    delete sidebar.dataset.sheetDragging;
    try {
      if (handle.hasPointerCapture(pointerId)) {
        handle.releasePointerCapture(pointerId);
      }
    } catch {
      // Pointer capture can already be released on cancel.
    }
  }

  function activate(snap: PlaceSheetSnap): void {
    if (active) return;
    sidebar.style.setProperty("--places-sheet-edge", `${SHEET_EDGE_PX}px`);
    sidebar.style.setProperty("--places-sheet-peek", `${SHEET_PEEK_PX}px`);
    sidebar.style.setProperty("--places-sheet-layout-shift", "0px");
    document.documentElement.dataset.placesSheet = "active";
    active = true;
    currentSnap = snap;
    recomputeGeometry();
    applySnapState(currentSnap, { animate: false, notify: false });
    if (animationFrame !== null) {
      window.cancelAnimationFrame(animationFrame);
    }
    animationFrame = window.requestAnimationFrame(() => {
      animationFrame = null;
      if (active) {
        sidebar.dataset.sheetAnimated = "true";
      }
    });
  }

  function deactivate(): void {
    if (!active) return;
    clearDrag();
    suppressClickUntil = 0;
    if (animationFrame !== null) {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = null;
    }
    active = false;
    delete document.documentElement.dataset.placesSheet;
    delete sidebar.dataset.sheetSnap;
    delete sidebar.dataset.sheetAnimated;
    delete sidebar.dataset.sheetDragging;
    for (const property of SHEET_STYLE_PROPERTIES) {
      sidebar.style.removeProperty(property);
    }
    body.inert = false;
    body.removeAttribute("aria-hidden");
    callbacks.onLayoutChange?.();
  }

  function setSnap(
    snap: PlaceSheetSnap,
    setOptions: { animate?: boolean } = {}
  ): void {
    if (!active) {
      currentSnap = snap;
      return;
    }
    applySnapState(snap, { animate: setOptions.animate !== false, notify: true });
  }

  function handleClick(event: MouseEvent): void {
    if (!active) return;
    if (event.detail !== 0 && performance.now() < suppressClickUntil) {
      suppressClickUntil = 0;
      event.preventDefault();
      return;
    }
    setSnap(nextDistinctPlaceSheetSnap(currentSnap, geometry));
  }

  function handlePointerDown(event: PointerEvent): void {
    suppressClickUntil = 0;
    if (!active) return;
    if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
    const targetOffset = geometry.offset[currentSnap];
    const startOffset = currentVisualOffset(targetOffset);
    drag = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startOffset,
      offset: startOffset,
      maxDistance: 0,
      samples: [{ y: event.clientY, time: event.timeStamp }],
    };
    try {
      handle.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is an enhancement; dragging still works without it.
    }
    sidebar.dataset.sheetDragging = "true";
    if (Math.abs(startOffset - targetOffset) > 0.5) {
      writeSheetOffset(startOffset);
    }
  }

  function handlePointerMove(event: PointerEvent): void {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const delta = event.clientY - drag.startY;
    const offset = clampPlaceSheetOffset(drag.startOffset + delta, geometry);
    drag.offset = offset;
    drag.maxDistance = Math.max(drag.maxDistance, Math.abs(delta));
    drag.samples.push({ y: event.clientY, time: event.timeStamp });
    while (
      drag.samples.length > 1 &&
      event.timeStamp - (drag.samples[0]?.time ?? event.timeStamp) > DRAG_SAMPLE_WINDOW_MS
    ) {
      drag.samples.shift();
    }
    writeSheetOffset(offset);
    if (event.cancelable) {
      event.preventDefault();
    }
  }

  function handlePointerEnd(event: PointerEvent, cancelled: boolean): void {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const currentDrag = drag;
    if (!cancelled) {
      currentDrag.samples.push({ y: event.clientY, time: event.timeStamp });
      while (
        currentDrag.samples.length > 1 &&
        event.timeStamp - (currentDrag.samples[0]?.time ?? event.timeStamp) >
          DRAG_SAMPLE_WINDOW_MS
      ) {
        currentDrag.samples.shift();
      }
    }
    const firstSample = currentDrag.samples[0];
    const lastSample = currentDrag.samples[currentDrag.samples.length - 1];
    let velocityY = 0;
    if (
      !cancelled &&
      firstSample &&
      lastSample &&
      lastSample.time > firstSample.time &&
      event.timeStamp - lastSample.time <= DRAG_SAMPLE_WINDOW_MS
    ) {
      velocityY = (lastSample.y - firstSample.y) / (lastSample.time - firstSample.time);
    }

    const finalOffset = currentDrag.offset;
    const dragged = currentDrag.maxDistance > SHEET_DRAG_CLICK_THRESHOLD_PX;
    clearDrag();

    if (!dragged) {
      // A tap or tiny movement: restore the current snap without notifying, then let click cycle.
      writeOffset(currentSnap, true);
      return;
    }

    if (!cancelled) {
      suppressClickUntil = performance.now() + 500;
    }

    const target = resolvePlaceSheetSnap({
      offset: finalOffset,
      velocityY: cancelled ? 0 : velocityY,
      geometry,
    });
    applySnapState(target, { animate: true, notify: true });
  }

  function handleViewportChange(): void {
    if (!active) return;
    recomputeGeometry({ notify: true });
  }

  function handleMediaChange(): void {
    if (desktopQuery.matches) {
      const wasActive = active;
      deactivate();
      if (wasActive) {
        callbacks.onSheetModeChange?.(false);
      }
      return;
    }
    activate(currentSnap);
    callbacks.onLayoutChange?.();
    callbacks.onSheetModeChange?.(true);
  }

  function start(): void {
    if (started) return;
    started = true;
    handle.addEventListener("click", handleClick);
    handle.addEventListener("pointerdown", handlePointerDown);
    handle.addEventListener("pointermove", handlePointerMove);
    handle.addEventListener("pointerup", (event) => handlePointerEnd(event, false));
    handle.addEventListener("pointercancel", (event) => handlePointerEnd(event, true));
    desktopQuery.addEventListener("change", handleMediaChange);
    window.addEventListener("resize", handleViewportChange);
    window.visualViewport?.addEventListener("resize", handleViewportChange);
    window.visualViewport?.addEventListener("scroll", handleViewportChange);
    document.fonts?.ready.then(handleViewportChange).catch(() => {});
    if (!desktopQuery.matches) {
      activate(currentSnap);
    }
  }

  return {
    start,
    setSnap,
    isActive: () => active,
    mapPaddingBottom: () => {
      if (!active) return 0;
      const visible =
        currentSnap === "peek" ? geometry.visibleHeight.peek : geometry.visibleHeight.half;
      return baseBottomGap + layoutShift + visible;
    },
    setCallbacks: (nextCallbacks: PlacesSheetCallbacks) => {
      callbacks = { ...callbacks, ...nextCallbacks };
    },
  };
}
