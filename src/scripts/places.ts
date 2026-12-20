import * as L from "leaflet";
import { MarkerClusterGroup } from "leaflet.markercluster";
import {
  countPlaces,
  filterPlaces,
  groupPlaces,
  locationGroupGlyph,
  parsePlacesState,
  serializePlacesState,
  type Place,
  type PlaceCategory,
  type PlaceGroup,
  type PlaceGrouping,
  type PlacesState,
} from "../lib/places";
import { GLYPHS } from "../lib/glyphs";
import { DESKTOP_MEDIA_QUERY, SHEET_TOP_GAP_PX } from "../lib/places-sheet";
import { createPlacesSheet } from "./places-sheet";

// Marker hit area plus popup-tip offset below the popup, keeping selected markers above the sheet.
const MAP_MARKER_CLEARANCE_PX = 44;
// Minimum map band kept for a positive popup/fit area. On very short maps the clamp
// below can reduce sheet clearance as a last resort so the band never goes negative.
const MAP_MIN_POPUP_BAND_PX = 64;
const MAP_FIT_BAND_FRACTION = 0.25;
const MAP_MAX_FIT_BAND_PX = 96;

const MARKER_ICON_HTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 36" width="28" height="36" aria-hidden="true" focusable="false"><path class="place-marker-shape" d="M14 1.5C7.2 1.5 2 6.6 2 13.1c0 7.4 8.8 15.6 11.2 20.2.5.9 1.7.9 2.2 0C17.8 28.7 26 20.5 26 13.1 26 6.6 20.8 1.5 14 1.5Z"/><circle class="place-marker-core" cx="14" cy="13" r="4.5"/></svg>`;

function createMarkerIcon(category: PlaceCategory, selected: boolean): L.DivIcon {
  const className = `place-marker place-marker--${category}${selected ? " place-marker--selected" : ""}`;
  return L.divIcon({
    className,
    html: MARKER_ICON_HTML,
    iconSize: [44, 44],
    iconAnchor: [22, 40],
    popupAnchor: [0, -36],
  });
}

const markerWithKeydown = new WeakSet<Element>();

function decorateMarker(
  marker: L.Marker,
  place: Place,
  selected: boolean,
  onActivate: () => void
): void {
  const element = marker.getElement();
  if (!element) return;
  element.dataset.placeMarkerId = place.id;
  element.setAttribute("role", "button");
  element.setAttribute("aria-label", selected ? `${place.name}, selected` : place.name);
  element.setAttribute("title", place.name);
  element.setAttribute("aria-pressed", String(selected));
  element.tabIndex = 0;
  if (markerWithKeydown.has(element)) return;
  markerWithKeydown.add(element);
  element.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    event.stopPropagation();
    onActivate();
  });
}

function createPopupContent(place: Place): HTMLElement {
  const content = document.createElement("article");
  content.className = "place-card";

  const name = document.createElement("div");
  name.className = "place-name";
  name.textContent = place.name;

  const details = document.createElement("div");
  details.className = "place-details";

  const description = document.createElement("p");
  description.className = "place-description";
  description.textContent = place.description;

  const address = document.createElement("p");
  address.className = "place-address";
  address.textContent = place.address;

  const mapsLink = document.createElement("a");
  mapsLink.className = "place-maps-link";
  mapsLink.href = place.googleMapsUrl;
  mapsLink.target = "_blank";
  mapsLink.rel = "noreferrer";
  mapsLink.setAttribute("aria-label", `${place.name} on Google Maps`);
  mapsLink.textContent = "Open in Google Maps";

  details.append(description, mapsLink);
  content.append(name, address, details);
  return content;
}

function initPlaces(): void {
  const root = document.querySelector<HTMLElement>("[data-places-explorer]");
  if (!root) return;

  const form = root.querySelector<HTMLFormElement>("[data-places-controls]");
  if (!form) return;

  const filtersToggle = form.querySelector<HTMLButtonElement>("[data-places-filters-toggle]");
  const filtersPanel = form.querySelector<HTMLElement>("[data-places-filters-panel]");
  if (!filtersToggle || !filtersPanel) return;

  const searchInput =
    form.querySelector<HTMLInputElement>("[data-places-search]") ??
    form.querySelector<HTMLInputElement>('input[name="q"]');
  const categorySelect = form.querySelector<HTMLSelectElement>('select[name="category"]');
  const tagSelect = form.querySelector<HTMLSelectElement>('select[name="tag"]');
  const groupSelect = form.querySelector<HTMLSelectElement>('select[name="group"]');
  const picker = form.querySelector<HTMLElement>("[data-places-area-picker]");
  const areaTrigger = picker?.querySelector<HTMLButtonElement>("[data-places-area-trigger]");
  const areaValue = picker?.querySelector<HTMLElement>("[data-places-area-value]");
  const areaPopover = picker?.querySelector<HTMLElement>("[data-places-area-popover]");
  if (!searchInput || !categorySelect || !tagSelect || !groupSelect) return;
  if (!picker || !areaTrigger || !areaValue || !areaPopover) return;

  const filtersToggleNode = filtersToggle;
  const filtersPanelNode = filtersPanel;
  const areaPicker = picker;
  const areaTriggerButton = areaTrigger;
  const areaValueNode = areaValue;
  const areaPopoverNode = areaPopover;

  const areaRadios = Array.from(
    areaPicker.querySelectorAll<HTMLInputElement>('input[name="area"][data-places-area-option]')
  );
  const areaExpandButtons = Array.from(
    areaPicker.querySelectorAll<HTMLButtonElement>("[data-area-expand]")
  );

  const countEl = root.querySelector<HTMLElement>("[data-places-count]");
  const listEl = root.querySelector<HTMLElement>("[data-places-list]");
  const emptyEl = root.querySelector<HTMLElement>("[data-places-empty]");
  const mapEl = root.querySelector<HTMLElement>("[data-places-map]");
  const sidebarEl = root.querySelector<HTMLElement>(".places-sidebar");
  const sheetHandleEl = root.querySelector<HTMLButtonElement>("[data-places-sheet-handle]");
  const sheetBodyEl = root.querySelector<HTMLElement>("[data-places-sheet-body]");
  const fallbackEl = root.querySelector<HTMLElement>("[data-places-map-fallback]");
  const dataEl = root.querySelector<HTMLScriptElement>("script[data-places-data]");
  if (
    !countEl ||
    !listEl ||
    !emptyEl ||
    !mapEl ||
    !sidebarEl ||
    !sheetHandleEl ||
    !sheetBodyEl ||
    !fallbackEl ||
    !dataEl
  ) {
    return;
  }

  let places: Place[];
  try {
    const parsed: unknown = JSON.parse(dataEl.textContent ?? "");
    if (!Array.isArray(parsed)) return;
    places = parsed as Place[];
  } catch {
    return;
  }

  const sidebarNode = sidebarEl;
  const searchField = searchInput;
  const categoryField = categorySelect;
  const tagField = tagSelect;
  const groupField = groupSelect;
  const countNode = countEl;
  const listNode = listEl;
  const emptyNode = emptyEl;
  const mapNode = mapEl;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const placeById = new Map<string, Place>();
  for (const place of places) {
    placeById.set(place.id, place);
  }

  const itemById = new Map<string, HTMLLIElement>();
  for (const item of root.querySelectorAll<HTMLLIElement>(".place-item[data-place-id]")) {
    const id = item.dataset.placeId;
    if (id !== undefined && id !== "") {
      itemById.set(id, item);
    }
  }

  const clearButtons = Array.from(
    root.querySelectorAll<HTMLButtonElement>("[data-places-clear]")
  );

  const parsedState = parsePlacesState(window.location.search, places);
  const initialSelectedPlaceId = parsedState.selectedPlaceId;
  let state: PlacesState = { ...parsedState, selectedPlaceId: null };
  const initialFiltersOpen =
    state.category !== "all" ||
    state.area !== "" ||
    state.tag !== "" ||
    state.group !== "area";
  let visiblePlaceIds = new Set<string>();
  let syncingMarkers = false;

  const placesSheet = createPlacesSheet(
    {
      sidebar: sidebarNode,
      handle: sheetHandleEl,
      body: sheetBodyEl,
      header: document.querySelector<HTMLElement>("header.menubar"),
    },
    { initialSnap: "half" }
  );
  placesSheet.start();

  const map = new L.Map(mapEl, {
    zoomControl: false,
    zoomAnimation: !reducedMotion,
    fadeAnimation: !reducedMotion,
    markerZoomAnimation: !reducedMotion,
  });
  map.setView([20, 0], 2, { animate: false });
  L.control.zoom({ position: "topright" }).addTo(map);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
  const clusterGroup = new MarkerClusterGroup({
    showCoverageOnHover: false,
    spiderfyOnMaxZoom: true,
    animate: !reducedMotion,
  });
  map.addLayer(clusterGroup as unknown as L.Layer);
  map.invalidateSize();

  const markersById = new Map<string, L.Marker>();
  const currentMarkers = new Set<L.Marker>();

  function mapPadding(): { topLeft: L.Point; bottomRight: L.Point } {
    const mapRect = mapNode.getBoundingClientRect();
    let left = 16;
    if (window.matchMedia(DESKTOP_MEDIA_QUERY).matches) {
      const sidebarRect = sidebarNode.getBoundingClientRect();
      left = Math.max(16, sidebarRect.right - mapRect.left + 16);
    }

    let top = 16;
    const zoomControl = mapNode.querySelector<HTMLElement>(".leaflet-control-zoom");
    if (zoomControl) {
      const zoomRect = zoomControl.getBoundingClientRect();
      if (zoomRect.width > 0 && zoomRect.height > 0) {
        top = Math.max(top, zoomRect.bottom - mapRect.top + 8);
      }
    }

    let attributionRect: DOMRect | null = null;
    const attribution = mapNode.querySelector<HTMLElement>(".leaflet-control-attribution");
    if (attribution) {
      const rect = attribution.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        attributionRect = rect;
      }
    }
    const attributionAtTop =
      attributionRect !== null && attributionRect.top - mapRect.top < mapRect.height / 2;
    if (attributionRect && attributionAtTop) {
      top = Math.max(top, attributionRect.bottom - mapRect.top + 8);
    }

    // Reserve space below the popup for the 44px marker hit area plus a small margin.
    let bottom = 53 + 8;
    if (attributionRect && !attributionAtTop) {
      bottom += mapRect.bottom - attributionRect.top + 8;
    }
    if (placesSheet.isActive()) {
      // Reserve the sheet height, the top gap and the marker hit area above the sheet.
      bottom = Math.max(
        bottom,
        placesSheet.mapPaddingBottom() + SHEET_TOP_GAP_PX + MAP_MARKER_CLEARANCE_PX
      );
    }

    // Clamp vertical padding to keep a positive popup band. On very short maps this
    // can reduce sheet clearance as a last resort so fit/autoPan never see a negative band.
    const mapHeight = mapRect.height;
    if (mapHeight > 0) {
      const minBand = Math.min(MAP_MIN_POPUP_BAND_PX, mapHeight);
      const maxTop = Math.max(0, mapHeight - minBand);
      top = Math.min(top, maxTop);
      const maxBottom = Math.max(0, mapHeight - top - minBand);
      bottom = Math.min(bottom, maxBottom);
    }

    return { topLeft: L.point(left, top), bottomRight: L.point(16, bottom) };
  }

  function fitPadding(): { topLeft: L.Point; bottomRight: L.Point } {
    const padding = mapPadding();
    const size = map.getSize();
    let top = padding.topLeft.y + 36;
    let bottom = padding.bottomRight.y;
    const minBand = Math.min(
      MAP_MAX_FIT_BAND_PX,
      Math.max(0, size.y) * MAP_FIT_BAND_FRACTION
    );
    const limit = Math.max(0, size.y - minBand);
    if (top + bottom > limit) {
      top = Math.min(top, padding.topLeft.y);
    }
    if (top + bottom > limit) {
      bottom = Math.max(0, limit - top);
    }
    if (top + bottom > limit) {
      top = Math.max(0, limit - bottom);
    }

    return {
      topLeft: L.point(padding.topLeft.x + 24, top),
      bottomRight: L.point(padding.bottomRight.x + 24, bottom),
    };
  }

  function syncPopupPadding(): void {
    const padding = mapPadding();
    const mapHeight = mapNode.getBoundingClientRect().height;
    const availableBand = mapHeight - padding.topLeft.y - padding.bottomRight.y;
    const contentMaxHeight = Math.max(32, Math.max(40, availableBand) - 16);
    mapNode.style.setProperty(
      "--places-popup-content-max-height",
      `${Math.floor(contentMaxHeight)}px`
    );
    for (const marker of markersById.values()) {
      const popup = marker.getPopup();
      if (!popup) continue;
      popup.options.autoPanPaddingTopLeft = padding.topLeft;
      popup.options.autoPanPaddingBottomRight = padding.bottomRight;
    }
  }

  // Leaflet popup autoPan pans via map.panBy with animation by default.
  // Force animate:false so the reveal is immediate and deterministic and respects
  // reduced motion, then restore the original method in finally.
  function openMarkerPopup(marker: L.Marker): void {
    const originalPanBy = map.panBy;
    map.panBy = function (offset: L.PointExpression, options?: L.PanOptions): L.Map {
      return originalPanBy.call(map, offset, { ...(options ?? {}), animate: false });
    };
    try {
      marker.openPopup();
    } finally {
      map.panBy = originalPanBy;
    }
  }

  function setFiltersOpen(open: boolean): void {
    filtersPanelNode.hidden = !open;
    filtersToggleNode.setAttribute("aria-expanded", String(open));
  }

  function syncAreaPicker(): void {
    let checked = areaRadios.find((radio) => radio.value === state.area);
    if (!checked) {
      checked = areaRadios.find((radio) => radio.value === "");
    }
    for (const radio of areaRadios) {
      radio.checked = radio === checked;
    }
    const label = (checked?.dataset.areaLabel ?? "").trim();
    areaValueNode.textContent = label !== "" ? label : "All areas";
  }

  function setAreaExpandButtonState(button: HTMLButtonElement, expanded: boolean): void {
    let name = button.dataset.areaName;
    if (name === undefined || name === "") {
      name = (button.getAttribute("aria-label") ?? "").replace(/^(?:Expand|Collapse)\s+/, "");
    }
    button.setAttribute("aria-expanded", String(expanded));
    button.setAttribute("aria-label", `${expanded ? "Collapse" : "Expand"} ${name}`);
  }

  function isAreaChildren(node: Element | null): node is HTMLElement {
    return (
      node instanceof HTMLElement &&
      node.classList.contains("places-area-children") &&
      node.hasAttribute("data-area-children")
    );
  }

  function areaChildrenFor(button: HTMLButtonElement): HTMLElement | null {
    const controls = button.getAttribute("aria-controls");
    if (controls !== null && controls !== "") {
      const controlled = document.getElementById(controls);
      if (controlled && areaPicker.contains(controlled) && isAreaChildren(controlled)) {
        return controlled;
      }
    }

    let sibling = button.nextElementSibling;
    while (sibling) {
      if (isAreaChildren(sibling)) return sibling;
      sibling = sibling.nextElementSibling;
    }

    let node = button.parentElement;
    while (node && node !== areaPopoverNode && node !== areaPicker) {
      const candidates = Array.from(
        node.querySelectorAll<HTMLElement>(".places-area-children[data-area-children]")
      ).filter((candidate) => !candidate.contains(button));
      if (candidates.length > 0) {
        return (
          candidates.find(
            (candidate) =>
              !candidates.some((other) => other !== candidate && other.contains(candidate))
          ) ?? candidates[0] ?? null
        );
      }
      node = node.parentElement;
    }
    return null;
  }

  function areaExpandButtonFor(children: HTMLElement): HTMLButtonElement | null {
    let node = children.parentElement;
    while (node && node !== areaPopoverNode && node !== areaPicker) {
      const container = node;
      const own = areaExpandButtons.find(
        (button) => container.contains(button) && !children.contains(button)
      );
      if (own && areaChildrenFor(own) === children) return own;
      node = container.parentElement;
    }
    return null;
  }

  function expandAreaAncestors(radio: HTMLInputElement): void {
    let ancestor = radio.parentElement;
    while (ancestor && ancestor !== areaPopoverNode && ancestor !== areaPicker) {
      if (isAreaChildren(ancestor)) {
        ancestor.hidden = false;
        const button = areaExpandButtonFor(ancestor);
        if (button) {
          setAreaExpandButtonState(button, true);
        }
      }
      ancestor = ancestor.parentElement;
    }
  }

  function setAreaPopoverOpen(
    open: boolean,
    options: { focus?: "trigger" | "radio" } = {}
  ): void {
    areaPopoverNode.hidden = !open;
    areaTriggerButton.setAttribute("aria-expanded", String(open));
    if (open) {
      const checked =
        areaRadios.find((radio) => radio.checked) ??
        areaRadios.find((radio) => radio.value === "") ??
        areaRadios[0];
      if (checked) {
        expandAreaAncestors(checked);
      }
      if ((options.focus ?? "radio") === "radio") {
        checked?.focus();
      } else if (options.focus === "trigger") {
        areaTriggerButton.focus();
      }
    } else if (options.focus === "trigger") {
      areaTriggerButton.focus();
    }
  }

  function syncControls(): void {
    searchField.value = state.query;
    categoryField.value = state.category === "all" ? "" : state.category;
    syncAreaPicker();
    tagField.value = state.tag;
    groupField.value = state.group;
  }

  function hasActiveFilters(): boolean {
    return (
      state.query.trim() !== "" ||
      state.category !== "all" ||
      state.area !== "" ||
      state.tag !== "" ||
      state.selectedPlaceId !== null
    );
  }

  function updateClearState(): void {
    const disabled = !hasActiveFilters();
    for (const button of clearButtons) {
      button.disabled = disabled;
    }
  }

  function updateSummary(visibleCount: number): void {
    countNode.textContent = countPlaces(visibleCount, places.length);
    emptyNode.hidden = visibleCount > 0;
    updateClearState();
  }

  function updateRows(): void {
    for (const [id, item] of itemById) {
      const selected = id === state.selectedPlaceId;
      item.classList.toggle("is-selected", selected);
      const button = item.querySelector<HTMLButtonElement>(".place-select");
      if (!button) continue;
      if (selected) {
        button.setAttribute("aria-current", "true");
      } else {
        button.removeAttribute("aria-current");
      }
    }
  }

  function updateMarkerIcons(ids: Iterable<string>): void {
    for (const id of ids) {
      const place = placeById.get(id);
      const marker = markersById.get(id);
      if (!place || !marker) continue;
      const selected = id === state.selectedPlaceId;
      marker.setIcon(createMarkerIcon(place.category, selected));
      decorateMarker(marker, place, selected, () => {
        selectPlace(id);
      });
    }
  }

  function changeSelection(nextId: string | null): void {
    const previousId = state.selectedPlaceId;
    state.selectedPlaceId = nextId;
    updateRows();
    updateClearState();
    if (previousId === nextId) return;
    const changedIds = new Set<string>();
    if (previousId !== null) changedIds.add(previousId);
    if (nextId !== null) changedIds.add(nextId);
    updateMarkerIcons(changedIds);
  }

  function syncUrl(): void {
    const queryString = serializePlacesState(state);
    const { pathname, hash } = window.location;
    const nextUrl = `${pathname}${queryString !== "" ? `?${queryString}` : ""}${hash}`;
    window.history.replaceState(null, "", nextUrl);
  }

  function revealMarker(id: string): void {
    const marker = markersById.get(id);
    if (!marker) return;
    if (clusterGroup.getVisibleParent(marker) === marker) {
      syncPopupPadding();
      openMarkerPopup(marker);
      return;
    }
    clusterGroup.zoomToShowLayer(marker, () => {
      if (state.selectedPlaceId !== id) return;
      syncPopupPadding();
      openMarkerPopup(marker);
    });
  }

  function selectPlace(id: string): void {
    if (!visiblePlaceIds.has(id)) return;
    changeSelection(id);
    syncUrl();
    if (placesSheet.isActive()) {
      placesSheet.setSnap("half");
    }
    revealMarker(id);
    if (window.matchMedia(DESKTOP_MEDIA_QUERY).matches) {
      const item = itemById.get(id);
      if (item) {
        item.scrollIntoView({ block: "nearest" });
      }
    }
  }

  function renderGroup(group: PlaceGroup, parent: HTMLElement | DocumentFragment): void {
    const section = document.createElement("section");
    section.className = "places-group";
    section.dataset.groupKey = group.key;
    section.dataset.groupDepth = String(group.depth);

    if (group.label !== "") {
      const tag = group.depth <= 0 ? "h2" : group.depth === 1 ? "h3" : "h4";
      const heading = document.createElement(tag);
      heading.className = "places-group-title";

      if (group.depth === 0 || group.depth === 1) {
        const glyph = locationGroupGlyph(
          group.depth === 0 ? "country" : "city",
          group.label
        );
        if (glyph) {
          const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          svg.setAttribute("class", `glyph glyph--${glyph} places-group-glyph`);
          svg.setAttribute("viewBox", "0 0 24 24");
          svg.setAttribute("aria-hidden", "true");
          svg.setAttribute("focusable", "false");
          svg.setAttribute("data-glyph", glyph);
          svg.innerHTML = GLYPHS[glyph];
          heading.append(svg);
        }
      }

      const label = document.createElement("span");
      label.textContent = group.label;
      heading.append(label);
      section.append(heading);
    }

    if (group.places.length > 0) {
      const items = document.createElement("ul");
      items.className = "places-items";
      for (const place of group.places) {
        const item = itemById.get(place.id);
        if (!item) continue;
        item.removeAttribute("hidden");
        items.append(item);
      }
      section.append(items);
    }

    for (const child of group.children) {
      renderGroup(child, section);
    }

    parent.append(section);
  }

  function renderList(visible: Place[]): void {
    listNode.replaceChildren();
    const fragment = document.createDocumentFragment();
    for (const group of groupPlaces(visible, state.group)) {
      renderGroup(group, fragment);
    }
    listNode.append(fragment);
    updateRows();
  }

  function syncMarkers(visible: Place[]): void {
    const nextMarkers = new Set<L.Marker>();
    for (const place of visible) {
      const marker = markersById.get(place.id);
      if (marker) nextMarkers.add(marker);
    }

    const toRemove: L.Marker[] = [];
    for (const marker of currentMarkers) {
      if (!nextMarkers.has(marker)) toRemove.push(marker);
    }
    const toAdd: L.Marker[] = [];
    for (const marker of nextMarkers) {
      if (!currentMarkers.has(marker)) toAdd.push(marker);
    }
    if (toRemove.length === 0 && toAdd.length === 0) return;

    syncingMarkers = true;
    try {
      for (const marker of toRemove) {
        marker.closePopup();
      }
      if (toRemove.length > 0) {
        clusterGroup.removeLayers(toRemove);
      }
      if (toAdd.length > 0) {
        clusterGroup.addLayers(toAdd);
      }
    } finally {
      syncingMarkers = false;
    }

    currentMarkers.clear();
    for (const marker of nextMarkers) {
      currentMarkers.add(marker);
    }
  }

  function fitMap(visible: Place[]): void {
    if (visible.length === 0) return;
    map.stop();
    const padding = fitPadding();
    if (visible.length === 1) {
      const place = visible[0];
      if (!place) return;
      const zoom = 15;
      const size = map.getSize();
      const target = padding.topLeft.add(
        L.point(
          (size.x - padding.topLeft.x - padding.bottomRight.x) / 2,
          (size.y - padding.topLeft.y - padding.bottomRight.y) / 2
        )
      );
      const projected = map.project(L.latLng(place.latitude, place.longitude), zoom);
      const centerPoint = projected.subtract(
        target.subtract(L.point(size.x / 2, size.y / 2))
      );
      const center = map.unproject(centerPoint, zoom);
      map.setView(center, zoom, { animate: false });
      return;
    }
    const bounds = L.latLngBounds(
      visible.map((place) => L.latLng(place.latitude, place.longitude))
    );
    map.fitBounds(bounds, {
      paddingTopLeft: padding.topLeft,
      paddingBottomRight: padding.bottomRight,
      maxZoom: 15,
      animate: false,
    });
  }

  function refresh(): void {
    const visible = filterPlaces(places, state);
    const nextVisibleIds = new Set<string>();
    for (const place of visible) {
      nextVisibleIds.add(place.id);
    }
    visiblePlaceIds = nextVisibleIds;

    if (state.selectedPlaceId !== null && !nextVisibleIds.has(state.selectedPlaceId)) {
      changeSelection(null);
    }

    renderList(visible);
    updateSummary(visible.length);
    syncPopupPadding();
    fitMap(visible);
    syncMarkers(visible);
    updateRows();
    syncUrl();
  }

  function clearFilters(): void {
    const previousSelectedId = state.selectedPlaceId;
    state = {
      ...state,
      query: "",
      category: "all",
      area: "",
      tag: "",
      selectedPlaceId: null,
    };
    if (previousSelectedId !== null) {
      markersById.get(previousSelectedId)?.closePopup();
    }
    syncControls();
    updateRows();
    if (previousSelectedId !== null) {
      updateMarkerIcons([previousSelectedId]);
    }
    refresh();
  }

  for (const place of places) {
    const marker = L.marker([place.latitude, place.longitude], {
      icon: createMarkerIcon(place.category, false),
      title: place.name,
      alt: place.name,
      keyboard: true,
    });
    const padding = mapPadding();
    marker.bindPopup(createPopupContent(place), {
      className: "paper-popup",
      maxWidth: 340,
      autoPanPaddingTopLeft: padding.topLeft,
      autoPanPaddingBottomRight: padding.bottomRight,
    });
    marker.on("add", () => {
      decorateMarker(marker, place, state.selectedPlaceId === place.id, () => {
        selectPlace(place.id);
      });
    });
    marker.on("click", () => {
      selectPlace(place.id);
    });
    marker.on("popupclose", (event: L.PopupEvent) => {
      if (syncingMarkers) return;
      if (state.selectedPlaceId !== place.id) return;
      if (event.popup !== marker.getPopup()) return;
      changeSelection(null);
      syncUrl();
    });
    markersById.set(place.id, marker);
  }

  placesSheet.setCallbacks({
    onSnapChange: (snap) => {
      if (snap === "peek" && !areaPopoverNode.hidden) {
        setAreaPopoverOpen(false);
      }
      syncPopupPadding();
    },
    onLayoutChange: () => {
      if (sheetBodyEl.inert && !areaPopoverNode.hidden) {
        setAreaPopoverOpen(false);
      }
      syncPopupPadding();
    },
    onSheetModeChange: () => {
      map.invalidateSize();
      refresh();
    },
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
  });

  filtersToggleNode.addEventListener("click", () => {
    setFiltersOpen(Boolean(filtersPanelNode.hidden));
  });

  searchInput.addEventListener("input", () => {
    state = { ...state, query: searchInput.value };
    refresh();
  });

  categorySelect.addEventListener("change", () => {
    const value = categorySelect.value;
    const category: PlaceCategory | "all" = value === "eat" || value === "visit" ? value : "all";
    state = { ...state, category };
    refresh();
  });

  areaTriggerButton.addEventListener("click", () => {
    if (areaPopoverNode.hidden) {
      setAreaPopoverOpen(true);
    } else {
      setAreaPopoverOpen(false, { focus: "trigger" });
    }
  });

  function toggleAreaExpandButton(button: HTMLButtonElement): void {
    const children = areaChildrenFor(button);
    if (!children) return;
    const expanded = Boolean(children.hidden);
    children.hidden = !expanded;
    setAreaExpandButtonState(button, expanded);
    button.focus();
  }

  areaPopoverNode.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest<HTMLButtonElement>("[data-area-expand]");
    if (!button || !areaPopoverNode.contains(button)) return;
    event.preventDefault();
    toggleAreaExpandButton(button);
  });

  areaPopoverNode.addEventListener("keydown", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest<HTMLButtonElement>("[data-area-expand]");
    if (!button || !areaPopoverNode.contains(button)) return;
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    toggleAreaExpandButton(button);
  });

  areaPicker.addEventListener("change", (event) => {
    const target = event.target;
    if (
      !(target instanceof HTMLInputElement) ||
      target.name !== "area" ||
      !target.hasAttribute("data-places-area-option") ||
      !target.checked ||
      !areaRadios.includes(target)
    ) {
      return;
    }
    state = { ...state, area: target.value };
    syncControls();
    refresh();
    setAreaPopoverOpen(false, { focus: "trigger" });
  });

  document.addEventListener("pointerdown", (event) => {
    if (areaPopoverNode.hidden) return;
    const target = event.target;
    if (target instanceof Node && areaPicker.contains(target)) return;
    setAreaPopoverOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || areaPopoverNode.hidden) return;
    event.preventDefault();
    setAreaPopoverOpen(false, { focus: "trigger" });
  });

  tagSelect.addEventListener("change", () => {
    state = { ...state, tag: tagSelect.value };
    refresh();
  });

  groupSelect.addEventListener("change", () => {
    const value = groupSelect.value;
    const group: PlaceGrouping = value === "category" || value === "none" ? value : "area";
    state = { ...state, group };
    refresh();
  });

  for (const button of clearButtons) {
    button.addEventListener("click", () => {
      clearFilters();
    });
  }

  listEl.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element) || !listEl.contains(target)) return;
    const button = target.closest<HTMLButtonElement>(".place-select");
    const hitArea = button
      ? null
      : target.closest<HTMLElement>(".place-address, .place-description");
    if (!button && !hitArea) return;
    if (hitArea) {
      if (target.closest("a, button, input, select, textarea, summary, [role='button']")) return;
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed && selection.toString().trim() !== "") return;
    }
    const item = (button ?? hitArea)?.closest<HTMLLIElement>(".place-item[data-place-id]");
    const placeId = item?.dataset.placeId;
    if (!item || placeId === undefined || placeId === "") return;
    if (hitArea) {
      item.querySelector<HTMLButtonElement>(".place-select")?.focus({ preventScroll: true });
    }
    selectPlace(placeId);
  });

  window.addEventListener("resize", () => {
    syncPopupPadding();
    map.invalidateSize();
  });

  syncControls();
  setFiltersOpen(initialFiltersOpen);
  setAreaPopoverOpen(false);
  form.removeAttribute("hidden");
  for (const button of root.querySelectorAll<HTMLButtonElement>("[data-place-select]")) {
    button.removeAttribute("hidden");
  }
  fallbackEl.hidden = true;

  map.invalidateSize();
  refresh();

  if (initialSelectedPlaceId !== null && visiblePlaceIds.has(initialSelectedPlaceId)) {
    selectPlace(initialSelectedPlaceId);
  }

  root.dataset.placesReady = "true";
}

initPlaces();
