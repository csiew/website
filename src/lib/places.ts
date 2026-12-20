import type { GlyphName } from "./glyphs";

export type PlaceCategory = "eat" | "visit";

export const PLACE_CATEGORIES: readonly PlaceCategory[] = ["eat", "visit"];

export type PlaceGrouping = "area" | "category" | "none";

export type Place = {
  id: string;
  name: string;
  description: string;
  category: PlaceCategory;
  tags: string[];
  country: string;
  city: string;
  suburb: string;
  address: string;
  latitude: number;
  longitude: number;
  googleMapsUrl: string;
  googleMapsShortUrl: string;
  notes: string;
  website?: string;
};

export type PlaceFilters = {
  query: string;
  category: PlaceCategory | "all";
  area: string;
  tag: string;
};

export type PlacesState = PlaceFilters & {
  group: PlaceGrouping;
  selectedPlaceId: string | null;
};

export const DEFAULT_PLACES_STATE: PlacesState = {
  query: "",
  category: "all",
  area: "",
  tag: "",
  group: "area",
  selectedPlaceId: null,
};

export type AreaNode = {
  name: string;
  key: string;
  count: number;
  children: AreaNode[];
};

export type AreaOption = {
  key: string;
  label: string;
  depth: number;
  count: number;
};

export type PlaceGroup = {
  key: string;
  label: string;
  depth: number;
  places: Place[];
  children: PlaceGroup[];
};

export type LocationGroupLevel = "country" | "city";

const LOCATION_GROUP_GLYPHS: Record<LocationGroupLevel, ReadonlyMap<string, GlyphName>> = {
  country: new Map([
    ["malaysia", "malaysia-flag"],
    ["australia", "australia-flag"],
  ]),
  city: new Map([
    ["george town", "penang-tree"],
    ["penang", "penang-tree"],
    ["melbourne", "flinders-street-station"],
  ]),
};

export function locationGroupGlyph(level: LocationGroupLevel, name: string): GlyphName | null {
  return LOCATION_GROUP_GLYPHS[level].get(name.trim().toLowerCase()) ?? null;
}

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const CATEGORY_LABELS: Record<PlaceCategory, string> = {
  eat: "Eat",
  visit: "Visit",
};

function compareText(a: string, b: string): number {
  return collator.compare(a, b);
}

function isPlaceCategory(value: unknown): value is PlaceCategory {
  return value === "eat" || value === "visit";
}

function isPlaceGrouping(value: unknown): value is PlaceGrouping {
  return value === "area" || value === "category" || value === "none";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function areaKey(country: string, city?: string, suburb?: string): string {
  return [country, city, suburb]
    .filter((value): value is string => value !== undefined)
    .map(slugify)
    .join(".");
}

type AreaRecord = {
  index: number;
  id: string | null;
  country: string;
  city: string;
  suburb: string;
};

type AreaNameUse = {
  index: number;
  id: string | null;
};

function readRequiredString(
  value: unknown,
  field: string,
  label: string,
  errors: string[]
): string | null {
  if (typeof value !== "string") {
    errors.push(`${label}: ${field} is required and must be a non-empty string`);
    return null;
  }
  const trimmed = value.trim();
  if (trimmed === "") {
    errors.push(`${label}: ${field} is required and must be a non-empty string`);
    return null;
  }
  return trimmed;
}

function readCoordinate(
  value: unknown,
  field: "latitude" | "longitude",
  min: number,
  max: number,
  label: string,
  errors: string[]
): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    errors.push(`${label}: ${field} must be a finite number between ${min} and ${max}`);
    return null;
  }
  return value;
}

function parseHttpsUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

function isValidGoogleMapsUrl(value: string): boolean {
  const url = parseHttpsUrl(value);
  if (url === null) {
    return false;
  }
  if (url.hostname === "maps.app.goo.gl") {
    return true;
  }
  if (url.hostname !== "www.google.com" && url.hostname !== "google.com") {
    return false;
  }
  return url.pathname.startsWith("/maps/");
}

function isValidGoogleMapsShortUrl(value: string): boolean {
  const url = parseHttpsUrl(value);
  if (url === null) {
    return false;
  }
  if (url.hostname === "maps.app.goo.gl") {
    return /^\/[A-Za-z0-9_-]+\/?$/.test(url.pathname);
  }
  return url.hostname === "goo.gl" && /^\/maps\/[A-Za-z0-9_-]+\/?$/.test(url.pathname);
}

function checkAreaCollision(
  seen: Map<string, Map<string, AreaNameUse>>,
  key: string,
  name: string,
  use: AreaNameUse,
  description: string,
  errors: string[]
): void {
  let names = seen.get(key);
  if (names === undefined) {
    names = new Map();
    seen.set(key, names);
  }
  if (names.has(name)) {
    return;
  }
  for (const [otherName, otherUse] of names) {
    const label = use.id === null ? `places[${use.index}]` : `places[${use.index}] (id "${use.id}")`;
    errors.push(
      `${label}: area slug collision for ${description}: "${name}" and "${otherName}" both use key "${key}" (first seen at places[${otherUse.index}])`
    );
    break;
  }
  names.set(name, use);
}

export function validatePlaces(input: unknown): Place[] {
  if (!Array.isArray(input)) {
    throw new Error("Invalid places data: expected an array of place records.");
  }

  const errors: string[] = [];
  const places: Place[] = [];
  const seenIds = new Map<string, number>();
  const areaRecords: AreaRecord[] = [];

  for (let i = 0; i < input.length; i++) {
    const item = input[i];
    const prefix = `places[${i}]`;
    if (!isRecord(item)) {
      errors.push(`${prefix}: expected an object`);
      continue;
    }

    const rawIdForLabel = typeof item.id === "string" ? item.id.trim() : "";
    const label = rawIdForLabel === "" ? prefix : `${prefix} (id "${rawIdForLabel}")`;
    const before = errors.length;

    let id: string | null = null;
    const validId = readRequiredString(item.id, "id", label, errors);
    if (validId !== null) {
      if (ID_PATTERN.test(validId)) {
        id = validId;
        const firstIndex = seenIds.get(id);
        if (firstIndex !== undefined) {
          errors.push(`${label}: duplicate id "${id}" (first used at places[${firstIndex}])`);
        } else {
          seenIds.set(id, i);
        }
      } else {
        errors.push(
          `${label}: id "${validId}" must be kebab-case (lowercase letters, digits and single hyphens)`
        );
      }
    }

    const name = readRequiredString(item.name, "name", label, errors);
    const description = readRequiredString(item.description, "description", label, errors);
    const country = readRequiredString(item.country, "country", label, errors);
    const city = readRequiredString(item.city, "city", label, errors);
    const suburb = readRequiredString(item.suburb, "suburb", label, errors);
    const address = readRequiredString(item.address, "address", label, errors);

    if (country !== null && slugify(country) === "") {
      errors.push(`${label}: country "${country}" slugifies to an empty area key`);
    }
    if (city !== null && slugify(city) === "") {
      errors.push(`${label}: city "${city}" slugifies to an empty area key`);
    }
    if (suburb !== null && slugify(suburb) === "") {
      errors.push(`${label}: suburb "${suburb}" slugifies to an empty area key`);
    }

    const category = isPlaceCategory(item.category) ? item.category : null;
    if (category === null) {
      errors.push(`${label}: category must be "eat" or "visit"`);
    }

    let tags: string[] | null = null;
    if (!Array.isArray(item.tags)) {
      errors.push(`${label}: tags must be an array of non-empty strings`);
    } else {
      const normalizedTags: string[] = [];
      const seenTags = new Set<string>();
      let tagsValid = true;
      for (let tagIndex = 0; tagIndex < item.tags.length; tagIndex++) {
        const rawTag: unknown = item.tags[tagIndex];
        if (typeof rawTag !== "string" || rawTag.trim() === "") {
          errors.push(`${label}: tags[${tagIndex}] must be a non-empty string`);
          tagsValid = false;
          continue;
        }
        const tag = rawTag.trim().toLowerCase();
        if (seenTags.has(tag)) {
          errors.push(`${label}: tags contains duplicate tag "${tag}"`);
          tagsValid = false;
          continue;
        }
        seenTags.add(tag);
        normalizedTags.push(tag);
      }
      if (tagsValid) {
        tags = normalizedTags;
      }
    }

    const latitude = readCoordinate(item.latitude, "latitude", -90, 90, label, errors);
    const longitude = readCoordinate(item.longitude, "longitude", -180, 180, label, errors);

    let notes: string | null = null;
    if (typeof item.notes === "string") {
      notes = item.notes.trim();
    } else {
      errors.push(`${label}: notes is required and must be a string`);
    }

    let googleMapsUrl: string | null = null;
    if (typeof item.googleMapsUrl !== "string" || item.googleMapsUrl.trim() === "") {
      errors.push(`${label}: googleMapsUrl is required and must be a valid https URL`);
    } else {
      const trimmedUrl = item.googleMapsUrl.trim();
      if (isValidGoogleMapsUrl(trimmedUrl)) {
        googleMapsUrl = trimmedUrl;
      } else {
        errors.push(
          `${label}: googleMapsUrl must be an https URL on www.google.com or google.com under /maps/, or on maps.app.goo.gl`
        );
      }
    }

    let googleMapsShortUrl: string | null = null;
    if (typeof item.googleMapsShortUrl !== "string" || item.googleMapsShortUrl.trim() === "") {
      errors.push(`${label}: googleMapsShortUrl is required and must be a valid https URL`);
    } else {
      const trimmedShortUrl = item.googleMapsShortUrl.trim();
      if (isValidGoogleMapsShortUrl(trimmedShortUrl)) {
        googleMapsShortUrl = trimmedShortUrl;
      } else {
        errors.push(
          `${label}: googleMapsShortUrl must be an https URL on maps.app.goo.gl with a share code, or on goo.gl under /maps/`
        );
      }
    }

    let website: string | undefined;
    if (item.website !== undefined) {
      if (typeof item.website !== "string" || item.website.trim() === "") {
        errors.push(`${label}: website must be a non-empty https URL when provided`);
      } else {
        const trimmedWebsite = item.website.trim();
        if (parseHttpsUrl(trimmedWebsite) === null) {
          errors.push(`${label}: website must be a valid https URL`);
        } else {
          website = trimmedWebsite;
        }
      }
    }

    if (country !== null && city !== null && suburb !== null) {
      areaRecords.push({ index: i, id, country, city, suburb });
    }

    if (
      errors.length > before ||
      id === null ||
      name === null ||
      description === null ||
      category === null ||
      tags === null ||
      country === null ||
      city === null ||
      suburb === null ||
      address === null ||
      latitude === null ||
      longitude === null ||
      notes === null ||
      googleMapsUrl === null ||
      googleMapsShortUrl === null
    ) {
      continue;
    }

    const place: Place = {
      id,
      name,
      description,
      category,
      tags,
      country,
      city,
      suburb,
      address,
      latitude,
      longitude,
      googleMapsUrl,
      googleMapsShortUrl,
      notes,
    };
    if (website !== undefined) {
      place.website = website;
    }
    places.push(place);
  }

  const countrySeen = new Map<string, Map<string, AreaNameUse>>();
  const citySeen = new Map<string, Map<string, AreaNameUse>>();
  const suburbSeen = new Map<string, Map<string, AreaNameUse>>();

  for (const record of areaRecords) {
    const use: AreaNameUse = { index: record.index, id: record.id };
    const countryKey = areaKey(record.country);
    if (countryKey === "") {
      continue;
    }
    checkAreaCollision(
      countrySeen,
      countryKey,
      record.country,
      use,
      `country "${record.country}"`,
      errors
    );
    if (slugify(record.city) === "") {
      continue;
    }
    const cityKey = areaKey(record.country, record.city);
    checkAreaCollision(
      citySeen,
      cityKey,
      record.city,
      use,
      `city "${record.city}" under country "${record.country}"`,
      errors
    );
    if (slugify(record.suburb) === "") {
      continue;
    }
    const suburbKey = areaKey(record.country, record.city, record.suburb);
    checkAreaCollision(
      suburbSeen,
      suburbKey,
      record.suburb,
      use,
      `suburb "${record.suburb}" under "${record.country} / ${record.city}"`,
      errors
    );
  }

  if (errors.length > 0) {
    throw new Error(`Invalid places data:\n${errors.map((error) => `- ${error}`).join("\n")}`);
  }

  return places;
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function collectTags(places: Place[]): string[] {
  const tags = new Set<string>();
  for (const place of places) {
    for (const tag of place.tags) {
      const normalized = tag.trim().toLowerCase();
      if (normalized !== "") {
        tags.add(normalized);
      }
    }
  }
  return Array.from(tags).sort(compareText);
}

export function searchPlaces(places: Place[], query: string): Place[] {
  const needle = query.trim().toLowerCase();
  if (needle === "") {
    return [...places];
  }
  return places.filter((place) => {
    const fields = [
      place.name,
      place.description,
      place.notes,
      ...place.tags,
      place.address,
      place.country,
      place.city,
      place.suburb,
    ];
    return fields.some((value) => value.toLowerCase().includes(needle));
  });
}

export function filterPlaces(places: Place[], filters: PlaceFilters): Place[] {
  const tag = filters.tag.trim().toLowerCase();
  return searchPlaces(places, filters.query).filter((place) => {
    if (filters.category !== "all" && place.category !== filters.category) {
      return false;
    }
    if (filters.area !== "") {
      const key = areaKey(place.country, place.city, place.suburb);
      if (key !== filters.area && !key.startsWith(`${filters.area}.`)) {
        return false;
      }
    }
    if (tag !== "" && !place.tags.some((value) => value.trim().toLowerCase() === tag)) {
      return false;
    }
    return true;
  });
}

type AreaTreeDraft = {
  name: string;
  key: string;
  depth: number;
  places: Place[];
  children: Map<string, AreaTreeDraft>;
};

function ensureAreaDraft(
  nodes: Map<string, AreaTreeDraft>,
  key: string,
  name: string,
  depth: number
): AreaTreeDraft {
  let node = nodes.get(key);
  if (node === undefined) {
    node = { name, key, depth, places: [], children: new Map() };
    nodes.set(key, node);
  }
  return node;
}

function buildAreaTree(places: Place[]): Map<string, AreaTreeDraft> {
  const countries = new Map<string, AreaTreeDraft>();

  for (const place of places) {
    const country = ensureAreaDraft(countries, areaKey(place.country), place.country, 0);
    const city = ensureAreaDraft(
      country.children,
      areaKey(place.country, place.city),
      place.city,
      1
    );
    const suburb = ensureAreaDraft(
      city.children,
      areaKey(place.country, place.city, place.suburb),
      place.suburb,
      2
    );
    suburb.places.push(place);
  }

  return countries;
}

function toAreaNodes(nodes: Map<string, AreaTreeDraft>): AreaNode[] {
  return Array.from(nodes.values())
    .sort((a, b) => compareText(a.name, b.name) || compareText(a.key, b.key))
    .map((node) => {
      const children = toAreaNodes(node.children);
      const count = children.reduce((sum, child) => sum + child.count, node.places.length);
      return {
        name: node.name,
        key: node.key,
        count,
        children,
      };
    });
}

export function buildAreaIndex(places: Place[]): AreaNode[] {
  return toAreaNodes(buildAreaTree(places));
}

export function buildAreaOptions(places: Place[]): AreaOption[] {
  const options: AreaOption[] = [];

  const append = (nodes: AreaNode[], trail: string[], depth: number): void => {
    for (const node of nodes) {
      const names = [...trail, node.name];
      options.push({
        key: node.key,
        label: names.join(" / "),
        depth,
        count: node.count,
      });
      append(node.children, names, depth + 1);
    }
  };

  append(buildAreaIndex(places), [], 0);
  return options;
}

function sortPlaces(places: Place[]): Place[] {
  return [...places].sort((a, b) => compareText(a.name, b.name) || compareText(a.id, b.id));
}

function toPlaceGroups(nodes: Map<string, AreaTreeDraft>): PlaceGroup[] {
  return Array.from(nodes.values())
    .sort((a, b) => compareText(a.name, b.name) || compareText(a.key, b.key))
    .map((node) => ({
      key: node.key,
      label: node.name,
      depth: node.depth,
      places: sortPlaces(node.places),
      children: toPlaceGroups(node.children),
    }));
}

export function groupPlaces(places: Place[], grouping: PlaceGrouping): PlaceGroup[] {
  if (grouping === "none") {
    return [
      {
        key: "all",
        label: "",
        depth: 0,
        places: sortPlaces(places),
        children: [],
      },
    ];
  }

  if (grouping === "category") {
    const groups: PlaceGroup[] = [];
    for (const category of PLACE_CATEGORIES) {
      const matches = sortPlaces(places.filter((place) => place.category === category));
      if (matches.length === 0) {
        continue;
      }
      groups.push({
        key: category,
        label: CATEGORY_LABELS[category],
        depth: 0,
        places: matches,
        children: [],
      });
    }
    return groups.sort((a, b) => compareText(a.label, b.label) || compareText(a.key, b.key));
  }

  return toPlaceGroups(buildAreaTree(places));
}

export function countPlaces(visible: number, total: number): string {
  return `Showing ${visible} of ${total} place${total === 1 ? "" : "s"}`;
}

export function parsePlacesState(search: string, places: Place[]): PlacesState {
  const params = new URLSearchParams(search);
  const query = (params.get("q") ?? "").trim();

  const rawCategory = params.get("category");
  const category: PlaceCategory | "all" = isPlaceCategory(rawCategory) ? rawCategory : "all";

  const areaParam = params.get("area");
  const areaKeys = new Set(buildAreaOptions(places).map((option) => option.key));
  const area = areaParam !== null && areaKeys.has(areaParam) ? areaParam : "";

  const tagParam = (params.get("tag") ?? "").trim().toLowerCase();
  const availableTags = new Set(collectTags(places));
  const tag = tagParam !== "" && availableTags.has(tagParam) ? tagParam : "";

  const rawGroup = params.get("group");
  const group: PlaceGrouping = isPlaceGrouping(rawGroup) ? rawGroup : "area";

  const filters: PlaceFilters = { query, category, area, tag };
  const placeParam = params.get("place");
  let selectedPlaceId: string | null = null;
  if (placeParam !== null && placeParam !== "") {
    const visible = filterPlaces(places, filters);
    if (visible.some((place) => place.id === placeParam)) {
      selectedPlaceId = placeParam;
    }
  }

  return { query, category, area, tag, group, selectedPlaceId };
}

export function serializePlacesState(state: PlacesState): string {
  const params = new URLSearchParams();
  const query = state.query.trim();
  if (query !== "") {
    params.set("q", query);
  }
  if (state.category !== "all") {
    params.set("category", state.category);
  }
  if (state.area !== "") {
    params.set("area", state.area);
  }
  if (state.tag !== "") {
    params.set("tag", state.tag);
  }
  if (state.group !== "area") {
    params.set("group", state.group);
  }
  if (state.selectedPlaceId !== null) {
    params.set("place", state.selectedPlaceId);
  }
  return params.toString();
}
