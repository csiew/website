import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  clampPlaceSheetOffset,
  computePlaceSheetGeometry,
  computePlaceSheetViewport,
  DESKTOP_MEDIA_QUERY,
  distinctPlaceSheetSnaps,
  nextDistinctPlaceSheetSnap,
  nextPlaceSheetSnap,
  resolvePlaceSheetSnap,
  SHEET_DRAG_CLICK_THRESHOLD_PX,
  SHEET_EDGE_PX,
  SHEET_FLING_VELOCITY_PX_PER_MS,
  SHEET_HALF_FRACTION,
  SHEET_HALF_MIN_EXTRA_PX,
  SHEET_HALF_MIN_MAP_BAND_PX,
  SHEET_PEEK_PX,
  SHEET_SNAPS,
  SHEET_TOP_GAP_PX,
  type PlaceSheetGeometry
} from "../../src/lib/places-sheet";

const root = resolve(import.meta.dirname, "../..");

const FIXTURE_PLACES = [
  {
    id: "penang-noodle",
    name: "Penang Noodle House",
    description: "Handmade noodles with a smoky wok hei aroma.",
    category: "eat",
    tags: ["noodles", "street food"],
    country: "Malaysia",
    city: "George Town",
    suburb: "Pulau Tikus",
    address: "Jalan Makan 1",
    latitude: 5.43,
    longitude: 100.31,
    googleMapsUrl: "https://www.google.com/maps/place/Penang+Noodle+House",
    googleMapsShortUrl: "https://maps.app.goo.gl/penangNoodle1",
    notes: "Best char koay teow stall"
  },
  {
    id: "georgetown-cafe",
    name: "Georgetown Cafe",
    description: "A quiet courtyard cafe for pour-over coffee.",
    category: "eat",
    tags: ["coffee", "cafe"],
    country: "Malaysia",
    city: "George Town",
    suburb: "Chinatown",
    address: "Lebuh Cinta 8",
    latitude: 5.41,
    longitude: 100.33,
    googleMapsUrl: "https://www.google.com/maps/place/Georgetown+Cafe",
    googleMapsShortUrl: "https://maps.app.goo.gl/georgetownCafe2",
    notes: "Quiet courtyard"
  },
  {
    id: "brunch-place",
    name: "Place 2",
    description: "Weekend brunch plates with house-baked bread.",
    category: "eat",
    tags: ["coffee", "brunch"],
    country: "Australia",
    city: "Melbourne",
    suburb: "Hawthorn",
    address: "Glenferrie Road",
    latitude: -37.82,
    longitude: 145.03,
    googleMapsUrl: "https://www.google.com/maps/place/Place+2",
    googleMapsShortUrl: "https://maps.app.goo.gl/brunchPlace3",
    notes: "Weekend brunch near the station",
    website: "https://example.com/place-2"
  },
  {
    id: "gallery-place",
    name: "Place 10",
    description: "A compact contemporary art gallery with rotating shows.",
    category: "visit",
    tags: ["museum"],
    country: "Australia",
    city: "Melbourne",
    suburb: "Melbourne CBD",
    address: "Swanston Street",
    latitude: -37.81,
    longitude: 144.96,
    googleMapsUrl: "https://www.google.com/maps/place/Place+10",
    googleMapsShortUrl: "https://maps.app.goo.gl/galleryPlace4",
    notes: "Modern art gallery"
  },
  {
    id: "cafe-central",
    name: "Café Central",
    description: "Brazilian espresso and pastries in Pinheiros.",
    category: "eat",
    tags: ["brazilian"],
    country: "Brazil",
    city: "São Paulo",
    suburb: "Pinheiros",
    address: "Rua das Flores 10",
    latitude: -23.55,
    longitude: -46.63,
    googleMapsUrl: "https://www.google.com/maps/place/Cafe+Central",
    googleMapsShortUrl: "https://maps.app.goo.gl/cafeCentral5",
    notes: "Espresso counter"
  }
];

const ids = (places: Array<{ id: string }>) => places.map((place) => place.id);

function basePlace(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "sample-place",
    name: "Sample Place",
    description: "A sample place for validation tests.",
    category: "eat",
    tags: ["sample"],
    country: "Malaysia",
    city: "George Town",
    suburb: "Pulau Tikus",
    address: "Pulau Tikus, George Town, Penang, Malaysia",
    latitude: 5.43,
    longitude: 100.31,
    googleMapsUrl: "https://www.google.com/maps/place/Sample+Place/data=!4m2!3m1!1s0x0:0x0",
    googleMapsShortUrl: "https://maps.app.goo.gl/samplePlace123",
    notes: "",
    ...overrides
  };
}

function filters(overrides: Record<string, unknown> = {}) {
  return {
    query: "",
    category: "all",
    area: "",
    tag: "",
    ...overrides
  };
}

type PlacesModule = typeof import("../../src/lib/places");

let api: PlacesModule | undefined;
let apiError: unknown;
let rawPlaces: unknown;

beforeAll(async () => {
  try {
    api = await import("../../src/lib/places");
  } catch (error) {
    apiError = error;
  }

  const jsonPath = resolve(root, "src/data/places.json");
  if (existsSync(jsonPath)) {
    rawPlaces = JSON.parse(readFileSync(jsonPath, "utf8"));
  }
});

function placesApi(): PlacesModule {
  if (apiError) {
    throw new Error(`src/lib/places could not be imported: ${String(apiError)}`);
  }
  if (!api) {
    throw new Error("src/lib/places did not load");
  }
  return api;
}

function seededPlaces(): ReturnType<PlacesModule["validatePlaces"]> {
  if (!rawPlaces) {
    throw new Error("src/data/places.json is missing or empty");
  }
  return placesApi().validatePlaces(rawPlaces);
}

function captureError(input: unknown): Error {
  const current = placesApi();
  let caught: unknown;
  try {
    current.validatePlaces(input);
  } catch (error) {
    caught = error;
  }
  expect(caught, `expected invalid input to throw: ${String(JSON.stringify(input))}`).toBeInstanceOf(Error);
  return caught as Error;
}

function expectInvalid(input: unknown, pattern: RegExp): Error {
  const error = captureError(input);
  expect(error.message).toMatch(pattern);
  return error;
}

describe("Places data and pure helpers", () => {
  it("WEB-PLACES-001: validates the real places data file and schema invariants", () => {
    const places = seededPlaces();

    expect(Array.isArray(rawPlaces), "places data is an array").toBe(true);
    if (!Array.isArray(rawPlaces)) return;
    expect(rawPlaces.length, "places data is non-empty").toBeGreaterThan(0);
    expect(places).toHaveLength(rawPlaces.length);
    expect(new Set(ids(places)).size, "place ids are unique").toBe(places.length);
    expect(
      new Set(places.map((place) => place.googleMapsShortUrl)).size,
      "Google Maps share links are unique"
    ).toBe(places.length);

    for (const place of places) {
      expect(place.address, `${place.id} is not a locality-only line`).not.toMatch(
        /^(?:Pulau Tikus|Dato Keramat|Sungai Pinang|Hawthorn|Melbourne CBD|Jeti Baru|Carlton|Carlton North|Fitzroy), /
      );
      expect(place.address, `${place.id} includes a street-level address`).toMatch(/\d/);
    }

    for (const place of places) {
      for (const field of [
        "id",
        "name",
        "description",
        "country",
        "city",
        "suburb",
        "address"
      ] as const) {
        expect(typeof place[field], `${field} is a string`).toBe("string");
        expect(place[field].trim().length, `${field} is non-empty`).toBeGreaterThan(0);
      }
      expect(["eat", "visit"], "category is eat or visit").toContain(place.category);
      expect(typeof place.notes, "notes is a string").toBe("string");

      if (place.website !== undefined) {
        expect(typeof place.website, "website is a string when present").toBe("string");
        expect(new URL(place.website).protocol, "website is https").toBe("https:");
      }

      expect(Number.isFinite(place.latitude)).toBe(true);
      expect(Number.isFinite(place.longitude)).toBe(true);
      expect(place.latitude).toBeGreaterThanOrEqual(-90);
      expect(place.latitude).toBeLessThanOrEqual(90);
      expect(place.longitude).toBeGreaterThanOrEqual(-180);
      expect(place.longitude).toBeLessThanOrEqual(180);

      expect(new URL(place.googleMapsUrl).protocol, "googleMapsUrl is https").toBe("https:");
      const shortUrl = new URL(place.googleMapsShortUrl);
      expect(shortUrl.protocol, "googleMapsShortUrl is https").toBe("https:");
      if (shortUrl.hostname === "goo.gl") {
        expect(shortUrl.pathname, "googleMapsShortUrl has a legacy Maps share path").toMatch(
          /^\/maps\/[A-Za-z0-9_-]+\/?$/
        );
      } else {
        expect(shortUrl.hostname, "googleMapsShortUrl uses an allowed share-link host").toBe(
          "maps.app.goo.gl"
        );
        expect(shortUrl.pathname, "googleMapsShortUrl has a share code").toMatch(
          /^\/[A-Za-z0-9_-]+\/?$/
        );
      }

      expect(Array.isArray(place.tags), "tags is an array").toBe(true);
      expect(new Set(place.tags).size, "tags are unique").toBe(place.tags.length);
      for (const tag of place.tags) {
        expect(typeof tag, "tag is a string").toBe("string");
        expect(tag, "tag is trimmed and lower-case").toBe(tag.trim().toLowerCase());
        expect(tag.length, "tag is non-empty").toBeGreaterThan(0);
      }
    }
  });

  it("WEB-PLACES-001: rejects malformed records with one aggregated error", () => {
    const current = placesApi();

    for (const input of [null, undefined, {}, "places", 42]) {
      expectInvalid(input, /array/i);
    }

    for (const field of [
      "id",
      "name",
      "description",
      "country",
      "city",
      "suburb",
      "address"
    ]) {
      const missing = basePlace();
      delete missing[field];
      expectInvalid([missing], new RegExp(field, "i"));
      expectInvalid([basePlace({ [field]: "" })], new RegExp(field, "i"));
      expectInvalid([basePlace({ [field]: "   " })], new RegExp(field, "i"));
    }

    expectInvalid([basePlace({ name: 42 })], /name/i);
    expectInvalid([basePlace({ description: 42 })], /description/i);
    expectInvalid([basePlace({ country: ["Malaysia"] })], /country/i);
    expectInvalid([basePlace({ notes: 42 })], /notes/i);
    const missingNotes = basePlace();
    delete missingNotes.notes;
    expectInvalid([missingNotes], /notes/i);
    expectInvalid([basePlace({ tags: "gelato" })], /tags/i);
    expectInvalid([basePlace({ tags: ["gelato", 42] })], /tags/i);
    expectInvalid([basePlace({ tags: [""] })], /tags/i);
    expectInvalid([basePlace({ tags: ["   "] })], /tags/i);
    expectInvalid([basePlace({ tags: ["gelato", "gelato"] })], /(tag|duplicate)/i);
    expectInvalid([basePlace({ tags: ["Gelato", " gelato "] })], /gelato/i);

    expectInvalid([basePlace({ category: "drink" })], /category/i);
    expectInvalid([basePlace({ category: "Eat" })], /category/i);
    const missingCategory = basePlace();
    delete missingCategory.category;
    expectInvalid([missingCategory], /category/i);

    for (const latitude of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 90.0001, -90.0001, "5.43"]) {
      expectInvalid([basePlace({ latitude })], /(latitude|lat)/i);
    }
    for (const longitude of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 180.0001, -180.0001, "100.31"]) {
      expectInvalid([basePlace({ longitude })], /(longitude|lng)/i);
    }
    expect(current.validatePlaces([basePlace({ id: "boundary", latitude: 90, longitude: -180 })])).toHaveLength(1);

    for (const id of ["Bad Id", "Bad-Id", "BAD", "bad_id", "-bad", "bad-", "bad--id", "bäd"]) {
      expectInvalid([basePlace({ id })], /(id|kebab)/i);
    }

    expectInvalid([basePlace({ id: "dup" }), basePlace({ id: "dup" })], /(duplicate|id)/i);
    expectInvalid([basePlace({ id: "dup" }), basePlace({ id: "  dup  " })], /(duplicate|id)/i);

    for (const googleMapsUrl of [
      "http://www.google.com/maps/place/X",
      "https://maps.google.com/maps/place/X",
      "https://www.google.com/search?q=x",
      "https://www.google.com/map/place/X",
      "https://example.com/maps/place/X",
      "https://maps.app.goo.gl.evil.com/abc",
      "https://google.com/notmaps/X",
      "not a url"
    ]) {
      expectInvalid([basePlace({ googleMapsUrl })], /googleMapsUrl/i);
    }
    for (const googleMapsUrl of [
      "https://google.com/maps/place/Thing",
      "https://maps.app.goo.gl/abc123",
      "https://www.google.com/maps/place/X/data=!4m2!3m1!1s0x0:0x0"
    ]) {
      expect(current.validatePlaces([basePlace({ googleMapsUrl })])).toHaveLength(1);
    }

    expect(current.validatePlaces([basePlace()])[0].website).toBeUndefined();
    expect(current.validatePlaces([basePlace({ website: "https://example.com" })])[0].website).toBe("https://example.com");
    for (const website of ["http://example.com", "ftp://example.com", "example.com", "not a url"]) {
      expectInvalid([basePlace({ website })], /website/i);
    }
    expectInvalid([basePlace({ website: 42 })], /website/i);

    const missingShortUrl = basePlace();
    delete missingShortUrl.googleMapsShortUrl;
    expectInvalid([missingShortUrl], /googleMapsShortUrl/i);
    for (const googleMapsShortUrl of ["", "   ", 42, null]) {
      expectInvalid([basePlace({ googleMapsShortUrl })], /googleMapsShortUrl/i);
    }
    for (const googleMapsShortUrl of [
      "http://maps.app.goo.gl/abc123",
      "https://maps.app.goo.gl.evil.com/abc123",
      "https://maps.app.goo.gl/",
      "https://maps.app.goo.gl//",
      "https://maps.app.goo.gl/a/b",
      "https://goo.gl/abc123",
      "https://goo.gl/maps/",
      "https://goo.gl/maps//",
      "https://www.google.com/maps/place/X",
      "https://example.com/abc123",
      "not a url"
    ]) {
      expectInvalid([basePlace({ googleMapsShortUrl })], /googleMapsShortUrl/i);
    }
    for (const googleMapsShortUrl of [
      "https://maps.app.goo.gl/abc123",
      "https://goo.gl/maps/abc123"
    ]) {
      expect(current.validatePlaces([basePlace({ googleMapsShortUrl })])).toHaveLength(1);
    }

    expectInvalid(
      [
        basePlace({ id: "sao-one", country: "Brazil", city: "São Paulo", suburb: "Pinheiros" }),
        basePlace({ id: "sao-two", country: "Brazil", city: "Sao Paulo", suburb: "Moema" })
      ],
      /(area|slug|city|São Paulo|Sao Paulo)/i
    );

    const aggregated = captureError([
      basePlace(),
      basePlace({ id: "bad-category", category: "drink", latitude: 91 }),
      basePlace({ id: "Bad Id", name: "" })
    ]);
    const message = aggregated.message;
    expect(message).toMatch(/\b1\b/);
    expect(message).toMatch(/\b2\b/);
    expect(message).toMatch(/bad-category/);
    expect(message.toLowerCase()).toContain("category");
    expect(message.toLowerCase()).toContain("latitude");
    expect(message.toLowerCase()).toContain("id");
    expect(message.toLowerCase()).toContain("name");
  });

  it("WEB-PLACES-001: rejects area names that slugify to an empty key", () => {
    const current = placesApi();
    const cases = [
      { id: "empty-country", country: "日本", city: "Tokyo", suburb: "Shinjuku" },
      { id: "empty-city", country: "Japan", city: "東京", suburb: "Shinjuku" },
      { id: "empty-suburb", country: "Japan", city: "Tokyo", suburb: "新宿" }
    ];

    for (const values of cases) {
      const error = expectInvalid(
        [basePlace(values)],
        /(places\[0\]|empty-(country|city|suburb))/i
      );
      expect(error.message).toMatch(
        new RegExp(`(places\\[0\\]|${values.id}|${values.country}|${values.city}|${values.suburb})`, "i")
      );
    }
    expect(current.slugify("日本")).toBe("");
  });

  it("WEB-PLACES-001: normalizes tags and trims fields without losing data", () => {
    const current = placesApi();
    const input = [
      basePlace({
        id: "  sample-place  ",
        name: "  Sample Place  ",
        description: "  Handmade noodles in a cosy shop  ",
        tags: [" Gelato ", "ICE CREAM"],
        country: "  Malaysia  ",
        city: "  George Town  ",
        suburb: "  Pulau Tikus  ",
        address: "  Pulau Tikus, George Town  ",
        googleMapsShortUrl: "  https://maps.app.goo.gl/samplePlace123  ",
        notes: "  Try the queue  ",
        website: "  https://example.com/cafe  "
      })
    ];

    const result = current.validatePlaces(input);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      id: "sample-place",
      name: "Sample Place",
      description: "Handmade noodles in a cosy shop",
      category: "eat",
      tags: ["gelato", "ice cream"],
      country: "Malaysia",
      city: "George Town",
      suburb: "Pulau Tikus",
      address: "Pulau Tikus, George Town",
      latitude: 5.43,
      longitude: 100.31,
      googleMapsUrl: "https://www.google.com/maps/place/Sample+Place/data=!4m2!3m1!1s0x0:0x0",
      googleMapsShortUrl: "https://maps.app.goo.gl/samplePlace123",
      notes: "Try the queue",
      website: "https://example.com/cafe"
    });
    expect(result[0]).not.toBe(input[0]);
    expect(result[0].tags).not.toBe(input[0].tags);
  });

  it("WEB-PLACES-001: exposes shared category labels for lists, headings and filters", () => {
    const current = placesApi();

    expect(typeof current.CATEGORY_LABELS, "CATEGORY_LABELS is an object").toBe("object");
    expect(current.CATEGORY_LABELS, "CATEGORY_LABELS is not null").not.toBeNull();
    expect(current.CATEGORY_LABELS).toMatchObject({
      eat: "Eat",
      visit: "Visit"
    });
  });

  it("WEB-PLACES-001: exposes the default view state and category values", () => {
    const current = placesApi();

    expect(current.DEFAULT_PLACES_STATE).toEqual({
      query: "",
      category: "all",
      area: "",
      tag: "",
      group: "area",
      selectedPlaceId: null
    });
    expect(Array.from(current.PLACE_CATEGORIES)).toEqual(expect.arrayContaining(["eat", "visit"]));
  });

  it("WEB-PLACES-003: slugifies names and collects sorted unique tags", () => {
    const current = placesApi();

    expect(current.slugify("Côte d'Ivoire")).toBe("cote-d-ivoire");
    expect(current.slugify("  George Town!  ")).toBe("george-town");
    expect(current.slugify("São Paulo")).toBe("sao-paulo");
    expect(current.slugify("Melbourne CBD")).toBe("melbourne-cbd");
    expect(current.slugify("Crème brûlée")).toBe("creme-brulee");
    expect(current.slugify("Über Café 24")).toBe("uber-cafe-24");

    expect(current.collectTags(FIXTURE_PLACES)).toEqual([
      "brazilian",
      "brunch",
      "cafe",
      "coffee",
      "museum",
      "noodles",
      "street food"
    ]);
    expect(current.collectTags([])).toEqual([]);
  });

  it("WEB-PLACES-003: searches across place text fields and excludes category from search", () => {
    const current = placesApi();
    const search = (query: string) => current.searchPlaces(FIXTURE_PLACES, query);

    expect(ids(search("noodle"))).toEqual(["penang-noodle"]);
    expect(ids(search("handmade noodles"))).toEqual(["penang-noodle"]);
    expect(ids(search("HANDMADE NOODLES"))).toEqual(["penang-noodle"]);
    expect(ids(search("GALLERY"))).toEqual(["gallery-place"]);
    expect(ids(search("STREET"))).toEqual(["penang-noodle", "gallery-place"]);
    expect(ids(search("swanston"))).toEqual(["gallery-place"]);
    expect(ids(search("australia"))).toEqual(["brunch-place", "gallery-place"]);
    expect(ids(search("melbourne"))).toEqual(["brunch-place", "gallery-place"]);
    expect(ids(search("hawthorn"))).toEqual(["brunch-place"]);
    expect(ids(search("  noodle  "))).toEqual(["penang-noodle"]);
    expect(ids(search("   "))).toEqual(ids(FIXTURE_PLACES));
    expect(search("visit")).toEqual([]);
    expect(search("not-there")).toEqual([]);
  });

  it("WEB-PLACES-003: filters by category, hierarchical area key and exact tag", () => {
    const current = placesApi();
    const filter = (overrides: Record<string, unknown> = {}) =>
      current.filterPlaces(FIXTURE_PLACES, filters(overrides));

    expect(ids(filter())).toEqual(ids(FIXTURE_PLACES));
    expect(ids(filter({ category: "eat" }))).toEqual([
      "penang-noodle",
      "georgetown-cafe",
      "brunch-place",
      "cafe-central"
    ]);
    expect(ids(filter({ category: "visit" }))).toEqual(["gallery-place"]);

    expect(ids(filter({ area: "malaysia" }))).toEqual(["penang-noodle", "georgetown-cafe"]);
    expect(ids(filter({ area: "malaysia.george-town" }))).toEqual(["penang-noodle", "georgetown-cafe"]);
    expect(ids(filter({ area: "malaysia.george-town.pulau-tikus" }))).toEqual(["penang-noodle"]);
    expect(ids(filter({ area: "australia.melbourne.melbourne-cbd" }))).toEqual(["gallery-place"]);
    expect(filter({ area: "malaysia.george" })).toEqual([]);
    expect(filter({ area: "austria" })).toEqual([]);

    expect(ids(filter({ tag: "coffee" }))).toEqual(["georgetown-cafe", "brunch-place"]);
    expect(ids(filter({ tag: "  Coffee  " }))).toEqual(["georgetown-cafe", "brunch-place"]);
    expect(filter({ tag: "coff" })).toEqual([]);

    expect(
      ids(
        filter({
          query: "brunch",
          category: "eat",
          area: "australia.melbourne",
          tag: "coffee"
        })
      )
    ).toEqual(["brunch-place"]);
    expect(
      filter({
        query: "brunch",
        category: "visit",
        area: "australia.melbourne",
        tag: "coffee"
      })
    ).toEqual([]);
    expect(filter({ query: "brunch", area: "malaysia" })).toEqual([]);
  });

  it("WEB-PLACES-003: groups places by area, category and none in deterministic order", () => {
    const current = placesApi();

    expect(current.groupPlaces(FIXTURE_PLACES, "area")).toEqual([
      {
        key: "australia",
        label: "Australia",
        depth: 0,
        places: [],
        children: [
          {
            key: "australia.melbourne",
            label: "Melbourne",
            depth: 1,
            places: [],
            children: [
              {
                key: "australia.melbourne.hawthorn",
                label: "Hawthorn",
                depth: 2,
                places: [FIXTURE_PLACES[2]],
                children: []
              },
              {
                key: "australia.melbourne.melbourne-cbd",
                label: "Melbourne CBD",
                depth: 2,
                places: [FIXTURE_PLACES[3]],
                children: []
              }
            ]
          }
        ]
      },
      {
        key: "brazil",
        label: "Brazil",
        depth: 0,
        places: [],
        children: [
          {
            key: "brazil.sao-paulo",
            label: "São Paulo",
            depth: 1,
            places: [],
            children: [
              {
                key: "brazil.sao-paulo.pinheiros",
                label: "Pinheiros",
                depth: 2,
                places: [FIXTURE_PLACES[4]],
                children: []
              }
            ]
          }
        ]
      },
      {
        key: "malaysia",
        label: "Malaysia",
        depth: 0,
        places: [],
        children: [
          {
            key: "malaysia.george-town",
            label: "George Town",
            depth: 1,
            places: [],
            children: [
              {
                key: "malaysia.george-town.chinatown",
                label: "Chinatown",
                depth: 2,
                places: [FIXTURE_PLACES[1]],
                children: []
              },
              {
                key: "malaysia.george-town.pulau-tikus",
                label: "Pulau Tikus",
                depth: 2,
                places: [FIXTURE_PLACES[0]],
                children: []
              }
            ]
          }
        ]
      }
    ]);

    expect(current.groupPlaces([FIXTURE_PLACES[0]], "area")).toEqual([
      {
        key: "malaysia",
        label: "Malaysia",
        depth: 0,
        places: [],
        children: [
          {
            key: "malaysia.george-town",
            label: "George Town",
            depth: 1,
            places: [],
            children: [
              {
                key: "malaysia.george-town.pulau-tikus",
                label: "Pulau Tikus",
                depth: 2,
                places: [FIXTURE_PLACES[0]],
                children: []
              }
            ]
          }
        ]
      }
    ]);

    expect(current.groupPlaces(FIXTURE_PLACES, "category")).toEqual([
      {
        key: "eat",
        label: "Eat",
        depth: 0,
        places: [FIXTURE_PLACES[4], FIXTURE_PLACES[1], FIXTURE_PLACES[0], FIXTURE_PLACES[2]],
        children: []
      },
      {
        key: "visit",
        label: "Visit",
        depth: 0,
        places: [FIXTURE_PLACES[3]],
        children: []
      }
    ]);
    expect(current.groupPlaces(FIXTURE_PLACES.filter((place) => place.category === "eat"), "category")).toEqual([
      {
        key: "eat",
        label: "Eat",
        depth: 0,
        places: [FIXTURE_PLACES[4], FIXTURE_PLACES[1], FIXTURE_PLACES[0], FIXTURE_PLACES[2]],
        children: []
      }
    ]);

    expect(current.groupPlaces(FIXTURE_PLACES, "none")).toEqual([
      {
        key: "all",
        label: "",
        depth: 0,
        places: [
          FIXTURE_PLACES[4],
          FIXTURE_PLACES[1],
          FIXTURE_PLACES[0],
          FIXTURE_PLACES[2],
          FIXTURE_PLACES[3]
        ],
        children: []
      }
    ]);

    const twinB = { ...FIXTURE_PLACES[2], id: "twin-b", name: "Twin Place" };
    const twinA = { ...FIXTURE_PLACES[2], id: "twin-a", name: "Twin Place" };
    expect(ids(current.groupPlaces([twinB, twinA], "none")[0].places)).toEqual(["twin-a", "twin-b"]);
    expect(current.groupPlaces([], "area")).toEqual([]);
    expect(current.groupPlaces([], "category")).toEqual([]);
  });

  it("WEB-PLACES-003: maps location group names to section glyphs", () => {
    const current = placesApi();
    expect(typeof current.locationGroupGlyph, "locationGroupGlyph export").toBe("function");

    expect(current.locationGroupGlyph("country", "Malaysia")).toBe("malaysia-flag");
    expect(current.locationGroupGlyph("country", " malaysia ")).toBe("malaysia-flag");
    expect(current.locationGroupGlyph("country", "AUSTRALIA")).toBe("australia-flag");

    expect(current.locationGroupGlyph("city", "Melbourne")).toBe("flinders-street-station");
    expect(current.locationGroupGlyph("city", "  melbourne ")).toBe("flinders-street-station");
    expect(current.locationGroupGlyph("city", "George Town")).toBe("penang-tree");
    expect(current.locationGroupGlyph("city", "Penang")).toBe("penang-tree");
    expect(current.locationGroupGlyph("city", "  george town  ")).toBe("penang-tree");

    expect(current.locationGroupGlyph("country", "Atlantis")).toBeNull();
    expect(current.locationGroupGlyph("city", "Nowhere")).toBeNull();

    expect(
      current.locationGroupGlyph("country", "Melbourne"),
      "city glyph does not apply at country level"
    ).toBeNull();
    expect(
      current.locationGroupGlyph("country", "George Town"),
      "city glyph does not apply at country level"
    ).toBeNull();
    expect(
      current.locationGroupGlyph("city", "Malaysia"),
      "country glyph does not apply at city level"
    ).toBeNull();
    expect(
      current.locationGroupGlyph("city", "Australia"),
      "country glyph does not apply at city level"
    ).toBeNull();
  });

  it("WEB-PLACES-003: builds sorted hierarchical area options and stable area keys", () => {
    const current = placesApi();

    expect(current.buildAreaIndex(FIXTURE_PLACES)).toEqual([
      {
        name: "Australia",
        key: "australia",
        count: 2,
        children: [
          {
            name: "Melbourne",
            key: "australia.melbourne",
            count: 2,
            children: [
              { name: "Hawthorn", key: "australia.melbourne.hawthorn", count: 1, children: [] },
              { name: "Melbourne CBD", key: "australia.melbourne.melbourne-cbd", count: 1, children: [] }
            ]
          }
        ]
      },
      {
        name: "Brazil",
        key: "brazil",
        count: 1,
        children: [
          {
            name: "São Paulo",
            key: "brazil.sao-paulo",
            count: 1,
            children: [{ name: "Pinheiros", key: "brazil.sao-paulo.pinheiros", count: 1, children: [] }]
          }
        ]
      },
      {
        name: "Malaysia",
        key: "malaysia",
        count: 2,
        children: [
          {
            name: "George Town",
            key: "malaysia.george-town",
            count: 2,
            children: [
              {
                name: "Chinatown",
                key: "malaysia.george-town.chinatown",
                count: 1,
                children: []
              },
              {
                name: "Pulau Tikus",
                key: "malaysia.george-town.pulau-tikus",
                count: 1,
                children: []
              }
            ]
          }
        ]
      }
    ]);

    expect(current.buildAreaIndex([FIXTURE_PLACES[3]])).toEqual([
      {
        name: "Australia",
        key: "australia",
        count: 1,
        children: [
          {
            name: "Melbourne",
            key: "australia.melbourne",
            count: 1,
            children: [
              { name: "Melbourne CBD", key: "australia.melbourne.melbourne-cbd", count: 1, children: [] }
            ]
          }
        ]
      }
    ]);
    expect(current.buildAreaIndex([])).toEqual([]);

    const expectedOptions = [
      { key: "australia", label: "Australia", depth: 0, count: 2 },
      { key: "australia.melbourne", label: "Australia / Melbourne", depth: 1, count: 2 },
      {
        key: "australia.melbourne.hawthorn",
        label: "Australia / Melbourne / Hawthorn",
        depth: 2,
        count: 1
      },
      {
        key: "australia.melbourne.melbourne-cbd",
        label: "Australia / Melbourne / Melbourne CBD",
        depth: 2,
        count: 1
      },
      { key: "brazil", label: "Brazil", depth: 0, count: 1 },
      { key: "brazil.sao-paulo", label: "Brazil / São Paulo", depth: 1, count: 1 },
      {
        key: "brazil.sao-paulo.pinheiros",
        label: "Brazil / São Paulo / Pinheiros",
        depth: 2,
        count: 1
      },
      { key: "malaysia", label: "Malaysia", depth: 0, count: 2 },
      { key: "malaysia.george-town", label: "Malaysia / George Town", depth: 1, count: 2 },
      {
        key: "malaysia.george-town.chinatown",
        label: "Malaysia / George Town / Chinatown",
        depth: 2,
        count: 1
      },
      {
        key: "malaysia.george-town.pulau-tikus",
        label: "Malaysia / George Town / Pulau Tikus",
        depth: 2,
        count: 1
      }
    ];
    expect(current.buildAreaOptions(FIXTURE_PLACES)).toEqual(expectedOptions);
    expect(current.buildAreaOptions(FIXTURE_PLACES)).toEqual(expectedOptions);
    expect(current.buildAreaOptions([])).toEqual([]);
  });

  it("WEB-PLACES-003: counts visible and total places with singular and plural wording", () => {
    const current = placesApi();

    expect(current.countPlaces(1, 12)).toBe("Showing 1 of 12 places");
    expect(current.countPlaces(1, 1)).toBe("Showing 1 of 1 place");
    expect(current.countPlaces(0, 12)).toBe("Showing 0 of 12 places");
    expect(current.countPlaces(12, 12)).toBe("Showing 12 of 12 places");
  });

  it("WEB-PLACES-005: parses URL state with validation, defaults and hidden selections", () => {
    const current = placesApi();

    expect(
      current.parsePlacesState(
        "?q=brunch&category=eat&area=australia.melbourne&tag=coffee&group=category&place=brunch-place",
        FIXTURE_PLACES
      )
    ).toEqual({
      query: "brunch",
      category: "eat",
      area: "australia.melbourne",
      tag: "coffee",
      group: "category",
      selectedPlaceId: "brunch-place"
    });

    expect(current.parsePlacesState("", FIXTURE_PLACES)).toEqual(current.DEFAULT_PLACES_STATE);
    expect(current.parsePlacesState("?q=" + encodeURIComponent("  noodle  "), FIXTURE_PLACES).query).toBe(
      "noodle"
    );
    expect(current.parsePlacesState("?q=" + encodeURIComponent("   "), FIXTURE_PLACES).query).toBe("");
    expect(current.parsePlacesState("?area=australia.melbourne", FIXTURE_PLACES).area).toBe(
      "australia.melbourne"
    );
    expect(current.parsePlacesState("?area=australia.melbourne.nowhere", FIXTURE_PLACES).area).toBe("");

    expect(
      current.parsePlacesState(
        "?q=" +
          encodeURIComponent("   ") +
          "&category=drink&area=nowhere&tag=bogus&group=size&place=missing",
        FIXTURE_PLACES
      )
    ).toEqual(current.DEFAULT_PLACES_STATE);

    expect(
      current.parsePlacesState(
        "?q=brunch&category=drink&tag=bogus&group=category&place=missing",
        FIXTURE_PLACES
      )
    ).toEqual({
      query: "brunch",
      category: "all",
      area: "",
      tag: "",
      group: "category",
      selectedPlaceId: null
    });

    expect(
      current.parsePlacesState("?place=brunch-place&category=visit", FIXTURE_PLACES).selectedPlaceId
    ).toBeNull();
    expect(
      current.parsePlacesState("?place=penang-noodle&q=brunch", FIXTURE_PLACES).selectedPlaceId
    ).toBeNull();
    expect(
      current.parsePlacesState("?place=brunch-place&q=brunch", FIXTURE_PLACES).selectedPlaceId
    ).toBe("brunch-place");
  });

  it("WEB-PLACES-005: serializes URL state in parameter order and omits defaults", () => {
    const current = placesApi();
    const defaults = current.DEFAULT_PLACES_STATE;

    expect(current.serializePlacesState({ ...defaults })).toBe("");
    expect(current.serializePlacesState({ ...defaults, group: "category" })).toBe("group=category");
    expect(current.serializePlacesState({ ...defaults, group: "none" })).toBe("group=none");
    expect(current.serializePlacesState({ ...defaults, query: "noodle" })).toBe("q=noodle");
    expect(current.serializePlacesState({ ...defaults, category: "eat" })).toBe("category=eat");
    expect(current.serializePlacesState({ ...defaults, area: "australia.melbourne" })).toBe(
      "area=australia.melbourne"
    );
    expect(current.serializePlacesState({ ...defaults, tag: "noodles" })).toBe("tag=noodles");
    expect(current.serializePlacesState({ ...defaults, selectedPlaceId: "penang-noodle" })).toBe(
      "place=penang-noodle"
    );

    expect(
      current.serializePlacesState({
        query: "brunch",
        category: "eat",
        area: "australia.melbourne",
        tag: "coffee",
        group: "category",
        selectedPlaceId: "brunch-place"
      })
    ).toBe("q=brunch&category=eat&area=australia.melbourne&tag=coffee&group=category&place=brunch-place");

    expect(
      current.serializePlacesState({
        query: "street food",
        category: "eat",
        area: "australia.melbourne",
        tag: "street food",
        group: "none",
        selectedPlaceId: null
      })
    ).toBe("q=street+food&category=eat&area=australia.melbourne&tag=street+food&group=none");
  });

  it("WEB-PLACES-005: round-trips fixture view state through the query string", () => {
    const current = placesApi();
    const state = {
      query: "brunch",
      category: "eat",
      area: "australia.melbourne",
      tag: "coffee",
      group: "category",
      selectedPlaceId: "brunch-place"
    };
    const query = current.serializePlacesState(state);

    expect(query).toBe(
      "q=brunch&category=eat&area=australia.melbourne&tag=coffee&group=category&place=brunch-place"
    );
    expect(current.parsePlacesState(`?${query}`, FIXTURE_PLACES)).toEqual(state);
  });

  it("WEB-PLACES-002: renders the static places page shell with server-rendered list and fallback", () => {
    const source = (path: string) => {
      const file = resolve(root, path);
      return existsSync(file) ? readFileSync(file, "utf8") : "";
    };

    const pagePath = "src/pages/places/index.astro";
    const explorerPath = "src/components/PlacesExplorer.astro";
    const pickerPath = "src/components/PlacesAreaPicker.astro";
    const placesCssPath = "src/styles/places.css";

    for (const path of [pagePath, explorerPath, pickerPath, placesCssPath]) {
      expect(existsSync(resolve(root, path)), `${path} exists`).toBe(true);
    }

    const page = source(pagePath);
    for (const snippet of [
      "validatePlaces",
      "BaseLayout",
      "PlacesExplorer",
      'page="places"',
      "fullBleedMain",
      'pathname="/places"',
      "Places to visit and eat at, plotted on a map.",
      "places.css",
      "SITE.name",
      "Places"
    ]) {
      expect(page, `${pagePath} contains ${snippet}`).toContain(snippet);
    }
    expect(page, `${pagePath} title uses Places and SITE.name`).toMatch(
      /title=\{[^}]*Places[^}]*SITE\.name|title=\{[^}]*SITE\.name[^}]*Places/s
    );

    const explorer = source(explorerPath);
    for (const snippet of [
      "buildAreaIndex",
      "locationGroupGlyph",
      "PlacesAreaPicker",
      "Glyph",
      "groupPlaces",
      "places-group-glyph",
      'data-group-depth="0"',
      'data-group-depth="1"',
      'data-group-depth="2"',
      "data-places-explorer",
      "data-places-controls",
      "data-places-filters-toggle",
      "data-places-filters-panel",
      "places-filters-panel",
      "hidden",
      "data-places-list",
      "data-places-empty",
      "data-places-map",
      "data-places-map-fallback",
      "data-places-data",
      "is:inline",
      'type="application/json"',
      "data-place-select",
      "data-place-id",
      "data-places-sheet-handle",
      "data-places-sheet-body",
      "places-sidebar-body",
      'aria-controls="places-sidebar-body"',
      'aria-expanded="true"',
      'aria-label="Expand places list"',
      "places-sheet-handle",
      "places-sheet-body",
      "places-sheet-grip",
      "place-select",
      "place-name-link",
      "place-address",
      "place-details",
      "place-maps-link",
      'target="_blank"',
      'rel="noreferrer"',
      "\\u003c",
      "The interactive map needs JavaScript. All places are listed alongside."
    ]) {
      expect(explorer, `${explorerPath} contains ${snippet}`).toContain(snippet);
    }
    expect(explorer, `${explorerPath} has no nested <main>`).not.toMatch(/<main\b/);
    for (const ariaLabelExpression of [
      "${place.name} website",
      "${place.name} on Google Maps"
    ]) {
      expect(
        explorer,
        `${explorerPath} contains aria-label expression ${ariaLabelExpression}`
      ).toContain(ariaLabelExpression);
    }
    expect(explorer, `${explorerPath} uses shared CATEGORY_LABELS`).toContain("CATEGORY_LABELS");
    expect(explorer, `${explorerPath} has no local categoryLabel helper`).not.toMatch(
      /\bcategoryLabel\b/
    );
    expect(explorer, `${explorerPath} renders place-tags conditionally from place.tags`).toMatch(
      /place\.tags\.length\s*(?:>\s*0)?\s*&&[\s\S]{0,300}class="place-tags"/
    );
    expect(explorer, `${explorerPath} maps place.tags into tag list items`).toMatch(
      /place\.tags\.map\(/
    );
    expect(explorer, `${explorerPath} renders place-notes conditionally from place.notes`).toMatch(
      /place\.notes\s*!==\s*["']{2}\s*&&[\s\S]{0,300}class="place-notes"/
    );
    expect(explorer, `${explorerPath} outputs place.notes inside .place-notes`).toMatch(
      /class="place-notes"[^>]*>\s*\{place\.notes\}\s*</s
    );
    expect(explorer, `${explorerPath} renders place.description inside .place-description`).toContain(
      "place-description"
    );
    expect(explorer, `${explorerPath} outputs place.description inside .place-description`).toMatch(
      /class="place-description"[^>]*>\s*\{place\.description\}\s*</s
    );
    expect(explorer, `${explorerPath} outputs place.address inside .place-address`).toMatch(
      /class="place-address"[^>]*>\s*\{place\.address\}\s*</s
    );
    const addressMarkupIndex = explorer.indexOf('class="place-address"');
    const detailsMarkupIndex = explorer.indexOf('class="place-details"');
    const nameMarkupIndex = explorer.indexOf('class="place-name"');
    expect(addressMarkupIndex, `${explorerPath} renders place-address`).toBeGreaterThan(-1);
    expect(
      nameMarkupIndex,
      `${explorerPath} renders address after the card title`
    ).toBeLessThan(addressMarkupIndex);
    expect(
      addressMarkupIndex,
      `${explorerPath} renders address before .place-details`
    ).toBeLessThan(detailsMarkupIndex);
    const detailsMarkup = explorer.slice(detailsMarkupIndex, explorer.indexOf("</div>", detailsMarkupIndex));
    expect(detailsMarkup, `${explorerPath} keeps address out of .place-details`).not.toContain(
      "place-address"
    );

    expect(explorer, `${explorerPath} imports PlacesAreaPicker`).toMatch(
      /import\s+PlacesAreaPicker\s+from/
    );
    expect(explorer, `${explorerPath} renders PlacesAreaPicker`).toMatch(
      /<PlacesAreaPicker\b/
    );
    expect(explorer, `${explorerPath} imports Glyph component`).toMatch(
      /import\s+Glyph\s+from\s+["'][^"']*Glyph\.astro["']/
    );
    expect(explorer, `${explorerPath} uses locationGroupGlyph`).toContain("locationGroupGlyph");
    expect(explorer, `${explorerPath} maps country glyphs`).toMatch(
      /locationGroupGlyph\(\s*["']country["']/
    );
    expect(explorer, `${explorerPath} maps city glyphs`).toMatch(
      /locationGroupGlyph\(\s*["']city["']/
    );
    expect(explorer, `${explorerPath} does not flatten groups`).not.toContain("flattenPlaceGroups");
    expect(explorer, `${explorerPath} has no native area select`).not.toContain('name="area"');

    const countryHeadingBlock = explorer.match(/<h2\b[\s\S]*?<\/h2>/)?.[0] ?? "";
    const cityHeadingBlock = explorer.match(/<h3\b[\s\S]*?<\/h3>/)?.[0] ?? "";
    const suburbHeadingBlock = explorer.match(/<h4\b[\s\S]*?<\/h4>/)?.[0] ?? "";
    expect(countryHeadingBlock, `${explorerPath} country heading exists`).not.toBe("");
    expect(cityHeadingBlock, `${explorerPath} city heading exists`).not.toBe("");
    expect(suburbHeadingBlock, `${explorerPath} suburb heading exists`).not.toBe("");
    expect(countryHeadingBlock, "country heading renders group glyph").toContain(
      "places-group-glyph"
    );
    expect(countryHeadingBlock, "country heading renders Glyph").toMatch(/<Glyph\b/);
    expect(cityHeadingBlock, "city heading renders group glyph").toContain("places-group-glyph");
    expect(cityHeadingBlock, "city heading renders Glyph").toMatch(/<Glyph\b/);
    expect(suburbHeadingBlock, "suburb heading has no group glyph").not.toContain(
      "places-group-glyph"
    );
    expect(suburbHeadingBlock, "suburb heading has no Glyph").not.toMatch(/<Glyph\b/);

    const filtersToggleTag =
      explorer.match(/<button\b[^>]*data-places-filters-toggle[^>]*>/s)?.[0] ?? "";
    expect(filtersToggleTag, `${explorerPath} filters toggle button exists`).not.toBe("");
    expect(filtersToggleTag, "filters toggle starts collapsed").toContain('aria-expanded="false"');
    expect(filtersToggleTag, "filters toggle controls panel").toContain(
      'aria-controls="places-filters-panel"'
    );
    const filtersPanelTag =
      explorer.match(/<[^>]*data-places-filters-panel[^>]*>/s)?.[0] ?? "";
    expect(filtersPanelTag, `${explorerPath} filters panel exists`).not.toBe("");
    expect(filtersPanelTag, "filters panel has stable id").toContain('id="places-filters-panel"');
    expect(filtersPanelTag, "filters panel starts hidden").toMatch(/\bhidden\b/);

    expect(explorer, `${explorerPath} list has no .place-meta`).not.toContain("place-meta");
    expect(explorer, `${explorerPath} list has no .place-category`).not.toContain(
      "place-category"
    );
    expect(explorer, `${explorerPath} list has no .place-area`).not.toContain("place-area");

    const picker = source(pickerPath);
    for (const snippet of [
      "data-places-area-picker",
      "data-places-area-trigger",
      'aria-controls="places-area-popover"',
      'id="places-area-popover"',
      "data-places-area-popover",
      "data-places-area-value",
      "All areas",
      'name="area"',
      'type="radio"',
      "data-places-area-option",
      "data-area-label",
      "data-area-expand",
      "aria-expanded",
      "places-area-choice",
      "places-area-children",
      "data-area-children",
      "places-area-label",
      "Area",
      "Expand ",
      "Collapse "
    ]) {
      expect(picker, `${pickerPath} contains ${snippet}`).toContain(snippet);
    }
    const areaChoiceIndex = picker.indexOf("places-area-choice");
    const areaExpandIndex = picker.indexOf("data-area-expand");
    expect(areaChoiceIndex, "area picker choice markup exists").toBeGreaterThan(-1);
    expect(areaExpandIndex, "area picker expand button markup exists").toBeGreaterThan(-1);
    expect(
      areaChoiceIndex,
      "area picker choice/label appears before its expand button in the row markup"
    ).toBeLessThan(areaExpandIndex);

    const placesScriptPath = "src/scripts/places.ts";
    const placesScript = source(placesScriptPath);
    for (const snippet of [
      "data-places-filters-toggle",
      "data-places-filters-panel",
      "data-places-area-trigger",
      "data-places-area-popover",
      "data-places-area-option",
      "data-area-expand",
      "locationGroupGlyph",
      "places-group-glyph"
    ]) {
      expect(placesScript, `${placesScriptPath} contains ${snippet}`).toContain(snippet);
    }
    expect(placesScript, `${placesScriptPath} does not flatten groups`).not.toContain(
      "flattenPlaceGroups"
    );
    expect(placesScript, `${placesScriptPath} imports glyph definitions`).toMatch(
      /from\s+["']\.\.\/lib\/glyphs["']|GLYPHS/
    );
    expect(placesScript, `${placesScriptPath} renders h2/h3/h4 headings`).toMatch(
      /["']h2["']/
    );
    expect(placesScript, `${placesScriptPath} renders h3 headings`).toMatch(/["']h3["']/);
    expect(placesScript, `${placesScriptPath} renders h4 headings`).toMatch(/["']h4["']/);

    const placesCss = source(placesCssPath);
    expect(placesCss, `${placesCssPath} hides [hidden] elements`).toMatch(
      /\[hidden\][^{]*\{[^}]*display:\s*none/s
    );
    expect(placesCss, `${placesCssPath} hides .places-empty[hidden]`).toMatch(
      /\.places-empty\[hidden\][\s\S]*?\{[^}]*display:\s*none/s
    );
    expect(placesCss, `${placesCssPath} hides .places-map-fallback[hidden]`).toMatch(
      /\.places-map-fallback\[hidden\][\s\S]*?\{[^}]*display:\s*none/s
    );
    expect(placesCss, `${placesCssPath} styles .place-website`).toMatch(
      /\.place-website(?![-\w])/
    );
    expect(placesCss, `${placesCssPath} styles street address as small print`).toMatch(
      /\.place-address\s*\{[^}]*font-size:\s*0\.74rem/s
    );
    expect(placesCss, `${placesCssPath} does not hide place address`).not.toMatch(
      /\.place-address\s*\{[^}]*display:\s*none/s
    );
    expect(placesCss, `${placesCssPath} does not use dead .place-website-link`).not.toContain(
      ".place-website-link"
    );
    for (const selector of [
      ".places-filters-toggle",
      ".places-filters-panel[hidden]",
      ".places-area-trigger",
      ".places-area-popover",
      ".places-area-popover[hidden]",
      ".places-area-choice",
      ".places-area-expand",
      ".places-area-children"
    ]) {
      expect(placesCss, `${placesCssPath} contains ${selector}`).toContain(selector);
    }
    const areaPickerCss = placesCss.match(/[^{}]*\.places-area-[^{}]*\{[^}]*\}/gs)?.join("\n") ?? "";
    expect(areaPickerCss, `${placesCssPath} lays out area tree rows with flex`).toMatch(
      /display:\s*flex/
    );
    expect(areaPickerCss, `${placesCssPath} right-aligns area expand buttons`).toMatch(
      /(?:justify-content\s*:\s*space-between|margin-(?:inline-)?left\s*:\s*auto|margin-inline-start\s*:\s*auto|flex\s*:\s*1)/s
    );
    expect(placesCss, `${placesCssPath} retains group heading rules`).toMatch(
      /\.places-group-title\s*\{/
    );
    expect(placesCss, `${placesCssPath} styles group glyphs`).toMatch(
      /\.places-group-glyph(?![-\w])[^{}]*\{[^}]*(?:width|height)[^}]*\}/s
    );
    for (const depth of ["0", "1", "2"]) {
      expect(
        placesCss,
        `${placesCssPath} retains depth-${depth} heading styles`
      ).toMatch(new RegExp(`\\.places-group\\[data-group-depth="${depth}"\\][^{]*\\.places-group-title`));
    }
    const indentedNestedGroupRules = [...placesCss.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(
      ([, selectors, body]) =>
        /data-group-depth="[12]"/.test(selectors) && /padding-left\s*:/.test(body)
    );
    expect(
      indentedNestedGroupRules,
      `${placesCssPath} has no indent padding for nested group levels`
    ).toEqual([]);
    for (const selector of [".place-meta", ".place-category", ".place-area"]) {
      expect(placesCss, `${placesCssPath} has no list ${selector} styling`).not.toContain(selector);
    }
    for (const snippet of [
      "min-width: 64rem",
      "max-width: 63.999rem",
      "calc(100dvh - var(--menubar-height, 5.5rem))",
      "50vh",
      "min-height: 20rem",
      "position: absolute",
      "overflow-y: auto",
      "20rem",
      ".places-sheet-handle",
      ".places-sheet-body",
      ':root[data-places-sheet="active"]',
      ':root[data-places-sheet="active"] .site-footer',
      "--places-sheet-shadow",
      "--places-sheet-visible-height",
      "scroll-padding-top",
      "env(safe-area-inset-bottom, 0px)"
    ]) {
      expect(placesCss, `${placesCssPath} contains ${snippet}`).toContain(snippet);
    }

    const baseSidebarBlock =
      placesCss.match(/(?:^|\n)\.places-sidebar\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(baseSidebarBlock, "base .places-sidebar block exists").not.toBe("");
    expect(
      baseSidebarBlock,
      "narrow sidebar horizontal padding tightened to 0.75rem"
    ).toMatch(/(?:padding(?:-inline)?\s*:\s*[^;]*\b0\.75rem\b)/);

    const desktopSidebarBlock =
      placesCss.match(
        /@media\s*\(min-width:\s*64rem\)\s*\{[\s\S]*?\.places-sidebar\s*\{([^}]*)\}/
      )?.[1] ?? "";
    expect(desktopSidebarBlock, "desktop .places-sidebar block exists").not.toBe("");
    expect(desktopSidebarBlock, "desktop sidebar is flush left").toMatch(/\bleft:\s*0\b/);
    expect(desktopSidebarBlock, "desktop sidebar is flush top").toMatch(/\btop:\s*0\b/);
    expect(desktopSidebarBlock, "desktop sidebar is flush bottom").toMatch(/\bbottom:\s*0\b/);
    expect(desktopSidebarBlock, "desktop sidebar has no floating shadow").not.toMatch(
      /box-shadow\s*:(?!\s*none)/
    );
    expect(desktopSidebarBlock, "desktop sidebar has a right divider").toMatch(
      /\bborder-right\s*:/
    );

    const layout = source("src/layouts/BaseLayout.astro");
    for (const snippet of ["fullBleedMain", "main--full-bleed", 'page !== "places"']) {
      expect(layout, `BaseLayout.astro contains ${snippet}`).toContain(snippet);
    }
    expect(source("src/styles/main.css"), "main.css defines main.main--full-bleed").toContain(
      "main.main--full-bleed"
    );
  });

  it("WEB-PLACES-004: bundles Leaflet and cluster code only for Places and configures OSM attribution and clustering", () => {
    const source = (path: string) => {
      const file = resolve(root, path);
      return existsSync(file) ? readFileSync(file, "utf8") : "";
    };

    const scriptPath = "src/scripts/places.ts";
    expect(existsSync(resolve(root, scriptPath)), `${scriptPath} exists`).toBe(true);
    const script = source(scriptPath);
    for (const snippet of [
      'from "leaflet"',
      "MarkerClusterGroup",
      "leaflet.markercluster",
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      "OpenStreetMap",
      "https://www.openstreetmap.org/copyright",
      "zoomControl: false",
      'position: "topright"',
      "zoomToShowLayer"
    ]) {
      expect(script, `${scriptPath} contains ${snippet}`).toContain(snippet);
    }

    expect(script, "popup builder does not clone or query the server item card").not.toContain(
      "cloneNode"
    );
    expect(script, "popup builder does not query an existing .place-card node").not.toMatch(
      /(?:querySelector(?:All)?|getElementsBy\w+|closest)\s*(?:<[^>]*>)?\(\s*["'`][^"'`]*\.place-card/
    );
    expect(script, "popup builder creates elements").toContain("createElement");
    for (const snippet of [
      "textContent",
      "place-description",
      "place-address",
      "place-maps-link",
      "place.description",
      "place.address",
      "place.googleMapsUrl"
    ]) {
      expect(script, `popup builder contains ${snippet}`).toContain(snippet);
    }
    expect(script, "popup builder excludes category and area fields").not.toMatch(
      /place-category|place-area/
    );

    const page = source("src/pages/places/index.astro");
    expect(page, "places page imports Leaflet CSS").toContain("leaflet/dist/leaflet.css");
    expect(page, "places page imports MarkerCluster CSS").toContain(
      "leaflet.markercluster/dist/MarkerCluster.Default.css"
    );
    expect(source("src/components/PlacesExplorer.astro"), "PlacesExplorer loads places script").toContain(
      "../scripts/places"
    );
    expect(source("src/layouts/BaseLayout.astro"), "BaseLayout stays free of Leaflet").not.toMatch(
      /leaflet/i
    );

    const packagePath = "package.json";
    expect(existsSync(resolve(root, packagePath)), `${packagePath} exists`).toBe(true);
    const pkg = JSON.parse(source(packagePath)) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    expect(pkg.dependencies?.leaflet, "leaflet dependency").toBeTruthy();
    expect(pkg.dependencies?.["leaflet.markercluster"], "leaflet.markercluster dependency").toBeTruthy();
    expect(pkg.devDependencies?.["@types/leaflet"], "@types/leaflet devDependency").toBeTruthy();
    expect(
      pkg.devDependencies?.["@types/leaflet.markercluster"],
      "no outdated @types/leaflet.markercluster"
    ).toBeUndefined();
  });

  it("WEB-PLACES-007: ships the self-hosted handwriting, paper textures and shared surface styles", () => {
    const source = (path: string) => {
      const file = resolve(root, path);
      return existsSync(file) ? readFileSync(file, "utf8") : "";
    };
    const fontPath = resolve(root, "public/fonts/nothing-you-could-do.woff2");
    const licensePath = resolve(root, "public/fonts/NothingYouCouldDo-OFL.txt");
    expect(existsSync(fontPath), "handwriting font exists").toBe(true);
    expect(existsSync(licensePath), "handwriting font license exists").toBe(true);
    expect(statSync(fontPath).size, "handwriting font is not empty").toBeGreaterThan(1000);
    expect(source("public/fonts/NothingYouCouldDo-OFL.txt")).toContain("SIL OPEN FONT LICENSE");

    for (const [file, budget] of [
      ["public/paper-grain-light.webp", 80_000],
      ["public/paper-grain-dark.webp", 80_000]
    ] as const) {
      const asset = resolve(root, file);
      expect(existsSync(asset), `${file} exists`).toBe(true);
      expect(statSync(asset).size, `${file} is non-empty`).toBeGreaterThan(500);
      expect(statSync(asset).size, `${file} respects texture budget`).toBeLessThan(budget);
    }

    const placesCss = source("src/styles/places.css");
    for (const snippet of [
      "@font-face",
      'font-family: "Nothing You Could Do"',
      'url("/fonts/nothing-you-could-do.woff2") format("woff2")',
      "--font-hand:",
      "--paper-texture: var(--paper-grain-light)",
      "--paper-texture: var(--paper-grain-dark)",
      ".paper-piece--sheet",
      ".paper-piece--note",
      ".paper-piece--field",
      ".paper-piece--tab",
      ".paper-piece--drawer",
      ".paper-popup .leaflet-popup-content-wrapper",
      "repeating-linear-gradient(to bottom, var(--places-stitch)"
    ]) {
      expect(placesCss, `places.css contains ${snippet}`).toContain(snippet);
    }
    expect(
      (placesCss.match(/--places-sheet-shadow\s*:/g) ?? []).length,
      "sheet shadow token is defined in light, explicit dark and system dark blocks"
    ).toBe(3);
    const systemDarkStart = placesCss.indexOf("@media (prefers-color-scheme: dark)");
    expect(systemDarkStart, "system dark token block exists").toBeGreaterThanOrEqual(0);
    expect(
      placesCss.slice(systemDarkStart),
      "system dark block defines the sheet shadow token"
    ).toContain("--places-sheet-shadow");
    expect(placesCss, "title uses the handwritten token").toMatch(
      /\.places-title\s*\{[^}]*font-family:\s*var\(--font-hand\)/s
    );
    expect(placesCss, "place names use the handwritten token").toMatch(
      /\.place-name\s*\{[^}]*font-family:\s*var\(--font-hand\)/s
    );
    expect(placesCss, "descriptions keep the body font").toMatch(
      /\.place-details\s*\{[^}]*font-family:\s*var\(--font-body\)/s
    );
    expect(placesCss, "group headings keep the display/body hierarchy").toMatch(
      /\.places-group\[data-group-depth="0"\][^{]*\.places-group-title\s*\{[^}]*font-family:\s*var\(--font-display\)/s
    );

    const surfacesCss = source("src/styles/surfaces.css");
    expect(surfacesCss, "surfaces.css defines the shared paper surface").toMatch(
      /\.paper-piece,\s*\.paper-popup \.leaflet-popup-content-wrapper(?:,[^{]+)?\s*\{/
    );
    for (const property of [
      "background-color: var(--paper-base",
      "background-image: var(--paper-image",
      "background-size: var(--paper-size",
      "background-position: var(--paper-pos",
      "background-repeat: var(--paper-repeat",
      "border: var(--paper-border",
      "border-radius: var(--paper-radius",
      "box-shadow: var(--paper-shadow"
    ]) {
      expect(surfacesCss, `paper surface uses ${property}`).toContain(property);
    }

    const explorer = source("src/components/PlacesExplorer.astro");
    for (const snippet of [
      "paperSurfaceVars",
      "style={paperVars}",
      "paper-piece paper-piece--sheet",
      "paper-piece paper-piece--note",
      "paper-piece paper-piece--field",
      "paper-piece paper-piece--tab"
    ]) {
      expect(explorer, `PlacesExplorer.astro contains ${snippet}`).toContain(snippet);
    }
    const picker = source("src/components/PlacesAreaPicker.astro");
    expect(picker, "area trigger uses paper field skin").toContain(
      "places-area-trigger paper-piece paper-piece--field"
    );
    expect(picker, "area popover uses paper drawer skin").toContain(
      "places-area-popover paper-piece paper-piece--drawer"
    );
    expect(source("src/scripts/places.ts"), "Leaflet popup opts into paper adapter").toContain(
      'className: "paper-popup"'
    );
    expect(source("package.json"), "package exposes paper texture generator").toContain(
      '"generate:paper": "node scripts/generate-paper-textures.mjs"'
    );
  });

  it("WEB-PLACES-007: disables map animations for reduced motion and scopes interactive map styles to Places", () => {
    const source = (path: string) => {
      const file = resolve(root, path);
      return existsSync(file) ? readFileSync(file, "utf8") : "";
    };

    const scriptPath = "src/scripts/places.ts";
    expect(existsSync(resolve(root, scriptPath)), `${scriptPath} exists`).toBe(true);
    const script = source(scriptPath);
    expect(script, "script queries the reduced-motion media query").toContain(
      "prefers-reduced-motion: reduce"
    );
    expect(script, "map zoom animation follows reduced motion").toMatch(
      /zoomAnimation\s*:\s*![^,\n}]*reduced/i
    );
    expect(script, "cluster/fit animation follows reduced motion").toMatch(
      /animate\s*:\s*![^,\n}]*reduced/i
    );

    const cssPath = "src/styles/places.css";
    expect(existsSync(resolve(root, cssPath)), `${cssPath} exists`).toBe(true);
    const css = source(cssPath);
    for (const selector of [
      ".place-marker",
      ".place-marker--selected",
      ".marker-cluster",
      ".leaflet-popup-content-wrapper",
      ".leaflet-control-zoom"
    ]) {
      expect(css, `${cssPath} contains ${selector}`).toContain(selector);
    }
  });

  it("WEB-PLACES-008: computes mobile sheet viewport and snap geometry from shared constants", () => {
    expect(DESKTOP_MEDIA_QUERY).toBe("(min-width: 64rem)");
    expect(SHEET_SNAPS).toEqual(["peek", "half", "full"]);
    expect(SHEET_EDGE_PX).toBe(8);
    expect(SHEET_PEEK_PX).toBe(56);
    expect(SHEET_TOP_GAP_PX).toBe(12);
    expect(SHEET_HALF_FRACTION).toBe(0.55);
    expect(SHEET_HALF_MIN_EXTRA_PX).toBe(192);
    expect(SHEET_HALF_MIN_MAP_BAND_PX).toBe(200);

    expect(
      computePlaceSheetViewport({
        layoutHeight: 844,
        visualHeight: 844,
        visualOffsetTop: 0,
        headerBottom: 64
      }),
      "no keyboard or visual viewport offset"
    ).toEqual({ viewportHeight: 844, headerBottom: 64, layoutShift: 0 });

    expect(
      computePlaceSheetViewport({
        layoutHeight: 844,
        visualHeight: 500,
        visualOffsetTop: 0,
        headerBottom: 64
      }),
      "on-screen keyboard shrinks the visible viewport"
    ).toEqual({ viewportHeight: 500, headerBottom: 64, layoutShift: 344 });

    expect(
      computePlaceSheetViewport({
        layoutHeight: 844,
        visualHeight: 500,
        visualOffsetTop: 100,
        headerBottom: 64
      }),
      "panned visual viewport moves the header out of view"
    ).toEqual({ viewportHeight: 500, headerBottom: 0, layoutShift: 244 });

    expect(
      computePlaceSheetViewport({
        layoutHeight: 844,
        visualHeight: 500,
        visualOffsetTop: 0,
        headerBottom: 640
      }).headerBottom,
      "header bottom is clamped to the visible viewport"
    ).toBe(500);

    const tall = computePlaceSheetGeometry({
      viewportHeight: 844,
      headerBottom: 64,
      topGap: SHEET_TOP_GAP_PX,
      bottomInset: SHEET_EDGE_PX,
      peekHeight: SHEET_PEEK_PX
    });
    const available = 844 - 64;
    const expectedFull = available - SHEET_TOP_GAP_PX - SHEET_EDGE_PX;
    const expectedHalf = available * SHEET_HALF_FRACTION;
    expect(tall.fullHeight, "full sheet height").toBe(expectedFull);
    expect(tall.visibleHeight.peek, "peek leaves the handle visible").toBe(SHEET_PEEK_PX);
    expect(tall.visibleHeight.half, "half uses the viewport fraction").toBeCloseTo(expectedHalf, 5);
    expect(tall.visibleHeight.full, "full uses the available height").toBe(expectedFull);
    expect(tall.offset.peek, "peek offset hides the body").toBeCloseTo(expectedFull - SHEET_PEEK_PX, 5);
    expect(tall.offset.half, "half offset").toBeCloseTo(expectedFull - expectedHalf, 5);
    expect(tall.offset.full, "full offset is zero").toBe(0);

    const short = computePlaceSheetGeometry({
      viewportHeight: 568,
      headerBottom: 56,
      topGap: SHEET_TOP_GAP_PX,
      bottomInset: SHEET_EDGE_PX,
      peekHeight: SHEET_PEEK_PX
    });
    const shortAvailable = 568 - 56;
    expect(short.fullHeight).toBe(shortAvailable - SHEET_TOP_GAP_PX - SHEET_EDGE_PX);
    expect(short.visibleHeight.half).toBeCloseTo(shortAvailable * SHEET_HALF_FRACTION, 5);
    expect(short.visibleHeight.half).toBeGreaterThanOrEqual(
      SHEET_PEEK_PX + SHEET_HALF_MIN_EXTRA_PX
    );

    const tiny = computePlaceSheetGeometry({
      viewportHeight: 300,
      headerBottom: 80,
      topGap: SHEET_TOP_GAP_PX,
      bottomInset: SHEET_EDGE_PX,
      peekHeight: SHEET_PEEK_PX
    });
    expect(tiny.fullHeight, "full height shrinks on tiny viewports").toBe(300 - 80 - 12 - 8);
    expect(
      tiny.visibleHeight.half,
      "tiny viewports cap half to keep the minimum map band above the sheet"
    ).toBe(SHEET_PEEK_PX);
    expect(tiny.offset.half, "half sits at the peek offset when the map band cap applies").toBe(
      tiny.fullHeight - SHEET_PEEK_PX
    );

    const landscape = computePlaceSheetGeometry({
      viewportHeight: 390,
      headerBottom: 90,
      topGap: SHEET_TOP_GAP_PX,
      bottomInset: 8,
      peekHeight: SHEET_PEEK_PX
    });
    expect(landscape.fullHeight).toBe(390 - 90 - 12 - 8);
    expect(
      landscape.visibleHeight.half,
      "landscape phone half sheet leaves the minimum map band plus the bottom inset"
    ).toBe(390 - 90 - 8 - SHEET_HALF_MIN_MAP_BAND_PX);
    expect(
      390 - 90 - 8 - landscape.visibleHeight.half,
      "map band between menubar and sheet top"
    ).toBe(SHEET_HALF_MIN_MAP_BAND_PX);

    const degenerate = computePlaceSheetGeometry({
      viewportHeight: 320,
      headerBottom: 68,
      topGap: SHEET_TOP_GAP_PX,
      bottomInset: 8,
      peekHeight: SHEET_PEEK_PX
    });
    expect(degenerate.fullHeight).toBe(320 - 68 - 12 - 8);
    expect(
      degenerate.visibleHeight.half,
      "very short viewports collapse half to peek instead of squeezing out the map"
    ).toBe(SHEET_PEEK_PX);
    expect(degenerate.offset.half).toBe(degenerate.offset.peek);
    expect(distinctPlaceSheetSnaps(degenerate), "degenerate half is skipped").toEqual([
      "peek",
      "full"
    ]);
    expect(nextDistinctPlaceSheetSnap("peek", degenerate)).toBe("full");
    expect(nextDistinctPlaceSheetSnap("half", degenerate)).toBe("full");
    expect(nextDistinctPlaceSheetSnap("full", degenerate)).toBe("peek");
    expect(
      resolvePlaceSheetSnap({
        offset: degenerate.offset.peek,
        velocityY: -0.6,
        geometry: degenerate
      }),
      "upward fling from peek reaches full without stopping at degenerate half"
    ).toBe("full");
    expect(
      resolvePlaceSheetSnap({
        offset: degenerate.offset.peek - 10,
        velocityY: 0,
        geometry: degenerate
      }),
      "nearest release toward peek in degenerate geometry"
    ).toBe("peek");

    const cramped = computePlaceSheetGeometry({
      viewportHeight: 100,
      headerBottom: 80,
      topGap: SHEET_TOP_GAP_PX,
      bottomInset: SHEET_EDGE_PX,
      peekHeight: SHEET_PEEK_PX
    });
    expect(cramped.fullHeight, "full height never drops below peek").toBe(SHEET_PEEK_PX);
    expect(cramped.visibleHeight.peek).toBe(SHEET_PEEK_PX);
    expect(cramped.offset.peek).toBe(0);
  });

  it("WEB-PLACES-008: cycles sheet snaps and clamps dragged offsets between full and peek", () => {
    expect(nextPlaceSheetSnap("peek")).toBe("half");
    expect(nextPlaceSheetSnap("half")).toBe("full");
    expect(nextPlaceSheetSnap("full")).toBe("peek");

    const geometry = computePlaceSheetGeometry({
      viewportHeight: 844,
      headerBottom: 64,
      topGap: SHEET_TOP_GAP_PX,
      bottomInset: SHEET_EDGE_PX,
      peekHeight: SHEET_PEEK_PX
    });
    expect(clampPlaceSheetOffset(-40, geometry), "clamped at full").toBe(0);
    expect(clampPlaceSheetOffset(geometry.offset.peek + 40, geometry), "clamped at peek").toBe(
      geometry.offset.peek
    );
    expect(clampPlaceSheetOffset(123.5, geometry), "inside bounds untouched").toBe(123.5);
  });

  it("WEB-PLACES-009: resolves drag release to nearest or fling-direction sheet snap", () => {
    expect(SHEET_FLING_VELOCITY_PX_PER_MS).toBe(0.5);
    expect(SHEET_DRAG_CLICK_THRESHOLD_PX).toBe(6);
    const geometry: PlaceSheetGeometry = computePlaceSheetGeometry({
      viewportHeight: 844,
      headerBottom: 64,
      topGap: SHEET_TOP_GAP_PX,
      bottomInset: SHEET_EDGE_PX,
      peekHeight: SHEET_PEEK_PX
    });

    expect(
      resolvePlaceSheetSnap({ offset: geometry.offset.half + 10, velocityY: 0, geometry }),
      "slow release snaps to nearest"
    ).toBe("half");
    expect(
      resolvePlaceSheetSnap({
        offset: geometry.offset.half + (geometry.offset.peek - geometry.offset.half) * 0.6,
        velocityY: 0,
        geometry
      }),
      "slow release near peek snaps to peek"
    ).toBe("peek");
    expect(
      resolvePlaceSheetSnap({ offset: geometry.offset.half, velocityY: -0.49, geometry }),
      "velocity below threshold uses nearest"
    ).toBe("half");
    expect(
      resolvePlaceSheetSnap({ offset: geometry.offset.half, velocityY: -0.5, geometry }),
      "upward fling at threshold moves toward full"
    ).toBe("full");
    expect(
      resolvePlaceSheetSnap({ offset: geometry.offset.half, velocityY: 0.8, geometry }),
      "downward fling moves toward peek"
    ).toBe("peek");
    expect(
      resolvePlaceSheetSnap({ offset: 0, velocityY: -2, geometry }),
      "upward fling at full stays full"
    ).toBe("full");
    expect(
      resolvePlaceSheetSnap({ offset: geometry.offset.peek, velocityY: 2, geometry }),
      "downward fling at peek stays peek"
    ).toBe("peek");
    expect(
      resolvePlaceSheetSnap({ offset: 8, velocityY: 0.9, geometry }),
      "downward fling from nearest full moves to half"
    ).toBe("half");
  });
});
