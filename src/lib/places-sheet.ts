export const DESKTOP_MEDIA_QUERY = "(min-width: 64rem)";

export const SHEET_SNAPS = ["peek", "half", "full"] as const;
export type PlaceSheetSnap = (typeof SHEET_SNAPS)[number];

export const SHEET_EDGE_PX = 8;
export const SHEET_TOP_GAP_PX = 12;
export const SHEET_PEEK_PX = 56;
export const SHEET_HALF_FRACTION = 0.55;
export const SHEET_HALF_MIN_EXTRA_PX = 192;
export const SHEET_HALF_MIN_MAP_BAND_PX = 200;

export const SHEET_FLING_VELOCITY_PX_PER_MS = 0.5;
export const SHEET_DRAG_CLICK_THRESHOLD_PX = 6;
export const SHEET_SNAP_EPSILON_PX = 0.5;

export type PlaceSheetViewportInput = {
  layoutHeight: number;
  visualHeight: number;
  visualOffsetTop: number;
  headerBottom: number;
};

export type PlaceSheetViewport = {
  viewportHeight: number;
  headerBottom: number;
  layoutShift: number;
};

export type PlaceSheetGeometryInput = {
  viewportHeight: number;
  headerBottom: number;
  topGap: number;
  bottomInset: number;
  peekHeight: number;
};

export type PlaceSheetGeometry = {
  fullHeight: number;
  visibleHeight: Record<PlaceSheetSnap, number>;
  offset: Record<PlaceSheetSnap, number>;
};

export type PlaceSheetDragResolution = {
  offset: number;
  velocityY: number;
  geometry: PlaceSheetGeometry;
};

/**
 * Convert layout and visual viewport measurements into the visible viewport
 * coordinates used by the sheet. On-screen keyboards shrink visualHeight and
 * move the visible bottom edge; layoutShift is the gap to keep below the sheet.
 */
export function computePlaceSheetViewport(input: PlaceSheetViewportInput): PlaceSheetViewport {
  const visualHeight = Math.max(0, input.visualHeight);
  const visualOffsetTop = Math.max(0, input.visualOffsetTop);
  const layoutShift = Math.max(0, input.layoutHeight - visualOffsetTop - visualHeight);
  const headerBottom = Math.min(
    visualHeight,
    Math.max(0, input.headerBottom - visualOffsetTop)
  );

  return { viewportHeight: visualHeight, headerBottom, layoutShift };
}

export function computePlaceSheetGeometry(input: PlaceSheetGeometryInput): PlaceSheetGeometry {
  const peekHeight = Math.max(0, input.peekHeight);
  const availableHeight = Math.max(0, input.viewportHeight - input.headerBottom);
  const fullHeight = Math.max(
    peekHeight,
    availableHeight - input.topGap - input.bottomInset
  );
  const visiblePeek = Math.min(peekHeight, fullHeight);
  const desiredHalf = Math.max(
    peekHeight + SHEET_HALF_MIN_EXTRA_PX,
    availableHeight * SHEET_HALF_FRACTION
  );
  const maxHalfForMap = Math.max(
    peekHeight,
    availableHeight - input.bottomInset - SHEET_HALF_MIN_MAP_BAND_PX
  );
  const visibleHalf = Math.min(fullHeight, desiredHalf, maxHalfForMap);
  const visibleFull = fullHeight;

  const visibleHeight: Record<PlaceSheetSnap, number> = {
    peek: visiblePeek,
    half: visibleHalf,
    full: visibleFull
  };

  return {
    fullHeight,
    visibleHeight,
    offset: {
      peek: fullHeight - visiblePeek,
      half: fullHeight - visibleHalf,
      full: 0
    }
  };
}

export function nextPlaceSheetSnap(snap: PlaceSheetSnap): PlaceSheetSnap {
  const index = SHEET_SNAPS.indexOf(snap);
  return SHEET_SNAPS[(index + 1) % SHEET_SNAPS.length] ?? "peek";
}

/**
 * Snaps with distinct visual positions. On very short or keyboard-shrunk
 * viewports `half` can have the same visible height as `peek`, so it must not
 * create an invisible intermediate state for clicks and drags.
 */
export function distinctPlaceSheetSnaps(geometry: PlaceSheetGeometry): PlaceSheetSnap[] {
  const distinct: PlaceSheetSnap[] = [];
  for (const snap of SHEET_SNAPS) {
    const offset = geometry.offset[snap];
    if (
      distinct.every(
        (other) => Math.abs(geometry.offset[other] - offset) > SHEET_SNAP_EPSILON_PX
      )
    ) {
      distinct.push(snap);
    }
  }
  return distinct;
}

export function isPlaceSheetSnapExpanded(
  snap: PlaceSheetSnap,
  geometry: PlaceSheetGeometry
): boolean {
  return geometry.offset[snap] < geometry.offset.peek - SHEET_SNAP_EPSILON_PX;
}

export function nextDistinctPlaceSheetSnap(
  snap: PlaceSheetSnap,
  geometry: PlaceSheetGeometry
): PlaceSheetSnap {
  const distinct = distinctPlaceSheetSnaps(geometry);
  if (distinct.length === 0) return snap;
  const currentIndex = distinct.indexOf(snap);
  if (currentIndex >= 0) {
    return distinct[(currentIndex + 1) % distinct.length] ?? snap;
  }
  const order = SHEET_SNAPS.indexOf(snap);
  for (let step = 1; step <= SHEET_SNAPS.length; step += 1) {
    const candidate = SHEET_SNAPS[(order + step) % SHEET_SNAPS.length];
    if (candidate && distinct.includes(candidate)) {
      return candidate;
    }
  }
  return distinct[0] ?? snap;
}

export function clampPlaceSheetOffset(offset: number, geometry: PlaceSheetGeometry): number {
  return Math.min(geometry.offset.peek, Math.max(0, offset));
}

export function resolvePlaceSheetSnap(input: PlaceSheetDragResolution): PlaceSheetSnap {
  const { offset, velocityY, geometry } = input;
  const snaps = distinctPlaceSheetSnaps(geometry);
  if (snaps.length === 0) return "peek";
  let nearestIndex = 0;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (let index = 0; index < snaps.length; index += 1) {
    const snap = snaps[index];
    if (!snap) continue;
    const distance = Math.abs(offset - geometry.offset[snap]);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestIndex = index;
    }
  }

  if (Math.abs(velocityY) < SHEET_FLING_VELOCITY_PX_PER_MS) {
    return snaps[nearestIndex] ?? "peek";
  }

  const direction = velocityY < 0 ? 1 : -1;
  const nextIndex = Math.min(snaps.length - 1, Math.max(0, nearestIndex + direction));
  return snaps[nextIndex] ?? "peek";
}
