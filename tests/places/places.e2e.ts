import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";

type SeedPlace = {
  id: string;
  name: string;
  description: string;
  category: "eat" | "visit";
  country: string;
  city: string;
  suburb: string;
  address: string;
  tags: string[];
  notes?: string;
  website?: string;
  googleMapsUrl: string;
  googleMapsShortUrl: string;
};

const seedPlaces = JSON.parse(
  readFileSync(resolve(process.cwd(), "src/data/places.json"), "utf8")
) as SeedPlace[];

const TILE_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64"
);

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const areaKey = (place: SeedPlace) =>
  [place.country, place.city, place.suburb].map(slugify).join(".");

const placeIds = (places: SeedPlace[]) =>
  places.map((place) => place.id).sort();

const areaCollator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

const orderedSeedPlaces = () =>
  [...seedPlaces].sort(
    (a, b) =>
      areaCollator.compare(a.country, b.country) ||
      areaCollator.compare(a.city, b.city) ||
      areaCollator.compare(a.suburb, b.suburb) ||
      areaCollator.compare(a.name, b.name) ||
      areaCollator.compare(a.id, b.id)
  );

const expectedLocationGlyph = (
  level: "country" | "city",
  name: string
): string | null => {
  const normalized = name.trim().toLowerCase();
  if (level === "country") {
    if (normalized === "malaysia") return "malaysia-flag";
    if (normalized === "australia") return "australia-flag";
    return null;
  }
  if (normalized === "melbourne") return "flinders-street-station";
  if (normalized === "george town" || normalized === "penang") return "penang-tree";
  return null;
};

type LocationHeading = {
  level: "h2" | "h3" | "h4";
  label: string;
  glyph: string | null;
};

const expectedLocationHierarchy = (places = seedPlaces): LocationHeading[] => {
  const seen = new Set<string>();
  const headings: LocationHeading[] = [];
  for (const place of orderedSeedPlaces().filter((candidate) => places.includes(candidate))) {
    const countryKey = `country:${place.country}`;
    if (!seen.has(countryKey)) {
      seen.add(countryKey);
      headings.push({
        level: "h2",
        label: place.country,
        glyph: expectedLocationGlyph("country", place.country)
      });
    }
    const cityKey = `city:${place.country}:${place.city}`;
    if (!seen.has(cityKey)) {
      seen.add(cityKey);
      headings.push({
        level: "h3",
        label: place.city,
        glyph: expectedLocationGlyph("city", place.city)
      });
    }
    const suburbKey = `suburb:${place.country}:${place.city}:${place.suburb}`;
    if (!seen.has(suburbKey)) {
      seen.add(suburbKey);
      headings.push({ level: "h4", label: place.suburb, glyph: null });
    }
  }
  return headings;
};

async function expectAreaHierarchy(
  page: Page,
  context: string,
  places = seedPlaces
): Promise<void> {
  const expected = expectedLocationHierarchy(places);
  for (const level of ["h2", "h3", "h4"] as const) {
    const expectedAtLevel = expected.filter((heading) => heading.level === level);
    const headings = page.locator(`[data-places-list] ${level}.places-group-title`);
    await expect(headings, `${context} ${level} heading labels`).toHaveText(
      expectedAtLevel.map((heading) => heading.label)
    );
    for (const [index, expectedHeading] of expectedAtLevel.entries()) {
      const heading = headings.nth(index);
      const glyphWrapper = heading.locator(".places-group-glyph");
      if (expectedHeading.glyph === null) {
        await expect(
          glyphWrapper,
          `${context} ${level} "${expectedHeading.label}" has no glyph`
        ).toHaveCount(0);
        continue;
      }
      await expect(
        glyphWrapper,
        `${context} ${level} "${expectedHeading.label}" glyph wrapper`
      ).toHaveCount(1);
      const glyphSvg = heading.locator(
        ".places-group-glyph[data-glyph], .places-group-glyph [data-glyph]"
      );
      await expect(
        glyphSvg,
        `${context} ${level} "${expectedHeading.label}" glyph svg`
      ).toHaveCount(1);
      await expect(glyphSvg).toHaveAttribute("data-glyph", expectedHeading.glyph);
      await expect(glyphSvg, `${context} glyph is decorative`).toHaveAttribute(
        "aria-hidden",
        "true"
      );
      expect(
        await glyphSvg.evaluate((element) => element.tagName.toLowerCase()),
        `${context} glyph element is an SVG`
      ).toBe("svg");
    }
  }
  await expect(
    page.locator("[data-places-list] h2, [data-places-list] h3, [data-places-list] h4"),
    `${context} total heading count`
  ).toHaveCount(expected.length);
  if (expected.length > 0) {
    await expect(
      page.locator("[data-places-list] .places-group .places-group"),
      `${context} nested groups`
    ).not.toHaveCount(0);
    for (const depth of ["0", "1", "2"]) {
      await expect(
        page.locator(`[data-places-list] .places-group[data-group-depth="${depth}"]`),
        `${context} depth ${depth} groups`
      ).not.toHaveCount(0);
    }
  }
}

async function expectNoAreaIndentation(page: Page, context: string): Promise<void> {
  const indentation = await page.evaluate(() => {
    const paddings = (selector: string) =>
      Array.from(document.querySelectorAll<HTMLElement>(selector)).map((element) =>
        Number.parseFloat(getComputedStyle(element).paddingLeft)
      );
    return {
      groups: paddings("[data-places-list] .places-group"),
      items: paddings("[data-places-list] .places-items"),
      headings: paddings("[data-places-list] .places-group-title")
    };
  });
  expect(indentation.groups.length, `${context} groups measured`).toBeGreaterThan(0);
  expect(indentation.items.length, `${context} items measured`).toBeGreaterThan(0);
  for (const value of indentation.groups) {
    expect(value, `${context} group has no left indent`).toBe(0);
  }
  for (const value of indentation.items) {
    expect(value, `${context} items list has no left indent`).toBe(0);
  }
  for (const value of indentation.headings) {
    expect(value, `${context} heading has no left indent`).toBe(0);
  }
}

async function openFilters(page: Page): Promise<void> {
  const toggle = page.locator("[data-places-filters-toggle]");
  const panel = page.locator("[data-places-filters-panel]");
  await expect(toggle, "filters toggle exists").toBeVisible();
  await expect(toggle).toHaveAttribute("aria-controls", "places-filters-panel");
  await expect(panel).toHaveAttribute("id", "places-filters-panel");
  if ((await toggle.getAttribute("aria-expanded")) !== "true") {
    await toggle.click();
  }
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(panel).toBeVisible();
  expect(
    await panel.evaluate((element) => element.hasAttribute("hidden")),
    "filters panel is expanded"
  ).toBe(false);
}

async function selectArea(page: Page, key: string): Promise<string> {
  await openFilters(page);
  const trigger = page.locator("[data-places-area-trigger]");
  await expect(trigger, "area picker trigger exists").toBeVisible();
  if ((await trigger.getAttribute("aria-expanded")) !== "true") {
    await trigger.click();
  }
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  const popover = page.locator("[data-places-area-popover]");
  await expect(popover, "area popover opens").toBeVisible();
  const radio = popover.locator(
    `input[type="radio"][name="area"][data-places-area-option][value="${key}"]`
  );
  for (let attempt = 0; attempt < 12; attempt++) {
    if (await radio.isVisible()) break;
    const expand = popover.locator('button[data-area-expand][aria-expanded="false"]:visible').first();
    if ((await expand.count()) === 0) break;
    await expand.click();
  }
  await expect(radio, `area radio ${key || "(all)"} visible`).toBeVisible();
  const label = ((await radio.getAttribute("data-area-label")) ?? "").trim();
  expect(label.length, `area option ${key || "(all)"} label`).toBeGreaterThan(0);
  await radio.check();
  await expect(popover, "area popover closes after selection").toBeHidden();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger.locator("[data-places-area-value]")).toHaveText(label);
  return label;
}

async function expectFocusVisible(locator: Locator, label: string): Promise<void> {
  const style = await locator.evaluate((element) => {
    const computed = getComputedStyle(element);
    return {
      focusVisible: element.matches(":focus-visible"),
      outlineStyle: computed.outlineStyle,
      outlineWidth: Number.parseFloat(computed.outlineWidth)
    };
  });
  expect(style.focusVisible, `${label} focus-visible`).toBe(true);
  expect(style.outlineStyle, `${label} outline style`).not.toBe("none");
  expect(style.outlineWidth, `${label} outline width`).toBeGreaterThan(0);
}

type SeedFilters = {
  query?: string;
  category?: SeedPlace["category"] | "all";
  area?: string;
  tag?: string;
};

const filteredSeedPlaces = (filters: SeedFilters = {}) => {
  const query = (filters.query ?? "").trim().toLowerCase();
  const category = filters.category ?? "all";
  const area = filters.area ?? "";
  const tag = (filters.tag ?? "").trim().toLowerCase();

  return seedPlaces.filter((place) => {
    if (query !== "") {
      const fields = [
        place.name,
        place.description,
        place.notes ?? "",
        ...place.tags,
        place.address,
        place.country,
        place.city,
        place.suburb
      ];
      if (!fields.some((value) => value.toLowerCase().includes(query))) {
        return false;
      }
    }
    if (category !== "all" && place.category !== category) {
      return false;
    }
    if (area !== "") {
      const key = areaKey(place);
      if (key !== area && !key.startsWith(`${area}.`)) {
        return false;
      }
    }
    if (tag !== "" && !place.tags.some((value) => value.trim().toLowerCase() === tag)) {
      return false;
    }
    return true;
  });
};

const countText = (visible: number, total: number) =>
  `Showing ${visible} of ${total} place${total === 1 ? "" : "s"}`;

type Box = {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
};

function insideBounds(inner: Box, outer: Box): boolean {
  return (
    inner.left >= outer.left - 1 &&
    inner.right <= outer.right + 1 &&
    inner.top >= outer.top - 1 &&
    inner.bottom <= outer.bottom + 1
  );
}

function rectsOverlap(a: Box, b: Box): boolean {
  const overlapWidth = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const overlapHeight = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return overlapWidth > 1 && overlapHeight > 1;
}

async function routeTiles(page: Page) {
  await page.unroute("https://tile.openstreetmap.org/**");
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TILE_PNG })
  );
}

async function gotoReady(page: Page, url: string) {
  await routeTiles(page);
  const response = await page.goto(url);
  expect(response?.status(), url).toBe(200);
  await expect(page.locator('[data-places-ready="true"]')).toHaveCount(1);
  await expect(page.locator(".leaflet-container")).toBeVisible();
}

async function visibleItemIds(page: Page): Promise<string[]> {
  return page
    .locator(".place-item")
    .evaluateAll((elements) =>
      elements
        .map((element) => element.getAttribute("data-place-id") ?? "")
        .sort()
    );
}

async function expectPopupContent(page: Page, place: SeedPlace): Promise<void> {
  const popup = page.locator(".leaflet-popup");
  await expect(popup, `${place.id} popup visible`).toBeVisible();
  await expect(popup.locator(".place-card"), `${place.id} popup card`).toHaveCount(1);
  await expect(popup.locator(".place-name"), `${place.id} popup name`).toHaveText(place.name);
  await expect(
    popup.locator(".place-description"),
    `${place.id} popup description`
  ).toHaveText(place.description);
  await expect(
    popup.locator(".place-card > .place-address"),
    `${place.id} popup address below title`
  ).toHaveText(place.address);
  await expect(
    popup.locator(".place-details .place-address"),
    `${place.id} popup address is not inside details`
  ).toHaveCount(0);
  const popupOrder = await popup.locator(".place-card").evaluate((card) =>
    Array.from(card.children).map((child) => child.className)
  );
  expect(popupOrder.slice(0, 3), `${place.id} popup card order`).toEqual([
    "place-name",
    "place-address",
    "place-details"
  ]);
  await expect(popup.locator(".place-maps-link"), `${place.id} popup maps link`).toHaveCount(1);
  for (const selector of [
    ".place-category",
    ".place-area",
    ".place-tags",
    ".place-notes",
    ".place-website"
  ]) {
    await expect(popup.locator(selector), `${place.id} popup excludes ${selector}`).toHaveCount(0);
  }
}

type Rgb = { r: number; g: number; b: number };

function parseRgb(color: string): Rgb | null {
  const match = color.match(/rgba?\(([^)]+)\)/);
  if (!match) return null;
  const parts = match[1]
    .split(/[,\s/]+/)
    .filter(Boolean)
    .map(Number);
  if (parts.length < 3 || parts.slice(0, 3).some((value) => !Number.isFinite(value))) {
    return null;
  }
  return { r: parts[0], g: parts[1], b: parts[2] };
}

function contrastRatio(foreground: string, background: string): number {
  const fg = parseRgb(foreground);
  const bg = parseRgb(background);
  expect(fg, `parse foreground colour ${foreground}`).not.toBeNull();
  expect(bg, `parse background colour ${background}`).not.toBeNull();
  if (!fg || !bg) return 0;
  const luminance = ({ r, g, b }: Rgb) => {
    const channels = [r, g, b].map((value) => {
      const channel = value / 255;
      return channel <= 0.03928
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  };
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

test("WEB-PLACES-002: renders /places with menubar, heading, metadata and grouped static list", async ({ page }) => {
  await gotoReady(page, "/places");

  const nav = page.getByRole("navigation", { name: "Primary" });
  await expect(nav.locator("a")).toHaveCount(4);
  const active = nav.locator('[aria-current="page"]');
  await expect(active).toHaveCount(1);
  await expect(active).toHaveText("Places");

  const heading = page.locator("h1");
  await expect(heading).toHaveCount(1);
  await expect(heading).toHaveText("Places.");

  await expect(page).toHaveTitle(/Places \| Clarence Siew/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/places\/?$/);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    "Places to visit and eat at, plotted on a map."
  );
  await expect(page.locator("main#main")).toHaveClass(/\bmain--full-bleed\b/);

  await expect(page.locator("section.places-explorer")).toHaveCount(1);
  await expect(page.locator("aside.places-sidebar")).toHaveCount(1);
  await expect(page.locator(".places-map-stage")).toHaveCount(1);
  await expect(page.locator("[data-places-map]")).toHaveCount(1);

  const controls = page.locator("[data-places-controls]");
  await expect(controls).toHaveCount(1);
  await expect(controls).toBeVisible();
  expect(
    await controls.evaluate((element) => element.hasAttribute("hidden")),
    "controls form hidden attribute removed"
  ).toBe(false);

  await expect(
    page.locator('[data-places-controls] input[name="q"]'),
    "search input visible"
  ).toBeVisible();
  const filtersToggle = page.locator("[data-places-filters-toggle]");
  const filtersPanel = page.locator("[data-places-filters-panel]");
  await expect(filtersToggle, "filters toggle visible").toBeVisible();
  await expect(filtersToggle).toHaveAttribute("aria-expanded", "false");
  await expect(filtersToggle).toHaveAttribute("aria-controls", "places-filters-panel");
  await expect(filtersPanel).toHaveAttribute("id", "places-filters-panel");
  await expect(filtersPanel).toBeHidden();
  expect(
    await filtersPanel.evaluate((element) => element.hasAttribute("hidden")),
    "filters panel starts hidden"
  ).toBe(true);
  await expect(page.locator("[data-places-count]"), "count stays visible").toBeVisible();

  const selectButtons = page.locator(".place-select");
  await expect(selectButtons).toHaveCount(seedPlaces.length);
  expect(
    await selectButtons.evaluateAll((elements) =>
      elements.every(
        (element) =>
          !element.hasAttribute("hidden") && getComputedStyle(element).display !== "none"
      )
    ),
    "place select buttons are visible"
  ).toBe(true);

  const emptyState = page.locator("[data-places-empty]");
  await expect(emptyState).toHaveCount(1);
  expect(
    await emptyState.evaluate((element) => element.hasAttribute("hidden")),
    "empty state has hidden attribute"
  ).toBe(true);
  await expect(emptyState).toBeHidden();

  const fallback = page.locator("[data-places-map-fallback]");
  expect(
    await fallback.evaluate((element) => element.hasAttribute("hidden")),
    "map fallback has hidden attribute"
  ).toBe(true);
  await expect(fallback).toBeHidden();

  await expect(page.locator(".leaflet-container")).toBeVisible();

  const dataScript = page.locator("script[data-places-data]");
  await expect(dataScript).toHaveCount(1);
  const embedded = JSON.parse((await dataScript.textContent()) ?? "null") as unknown;
  expect(Array.isArray(embedded), "embedded places JSON is an array").toBe(true);
  expect(embedded).toHaveLength(seedPlaces.length);

  await expect(page.locator(".place-item")).toHaveCount(seedPlaces.length);

  for (const place of seedPlaces) {
    const item = page.locator(`.place-item[data-place-id="${place.id}"]`);
    await expect(item, `${place.id} item exists`).toHaveCount(1);

    const nameLink = item.locator(".place-name-link");
    await expect(nameLink, `${place.id} name link hidden when hydrated`).toBeHidden();
    await expect(nameLink).toHaveAttribute("href", /^https:\/\/www\.google\.com\/maps\//);
    await expect(nameLink).toHaveAttribute("target", "_blank");
    expect((await nameLink.getAttribute("rel")) ?? "", `${place.id} name link rel`).toContain(
      "noreferrer"
    );

    const selectButton = item.locator(".place-select");
    await expect(selectButton, `${place.id} select button visible`).toBeVisible();
    await expect(selectButton).toHaveText(place.name);

    const cardOrder = await item.locator(".place-card").evaluate((card) =>
      Array.from(card.children).map((child) => child.className)
    );
    expect(cardOrder.slice(0, 3), `${place.id} card order`).toEqual([
      "place-name",
      "place-address",
      "place-details"
    ]);
    const addressElement = item.locator(".place-card > .place-address");
    await expect(addressElement, `${place.id} address appears once`).toHaveCount(1);
    await expect(addressElement, `${place.id} address visible`).toBeVisible();
    await expect(addressElement, `${place.id} address text`).toHaveText(place.address);
    const details = item.locator(".place-details");
    await expect(details).toHaveCount(1);
    await expect(details).toBeVisible();
    const detailsText = await details.innerText();
    expect(detailsText, `${place.id} details excludes address`).not.toContain(place.address);
    await expect(
      item.locator(".place-details .place-address"),
      `${place.id} address is not inside details`
    ).toHaveCount(0);
    const description = item.locator(".place-description");
    await expect(description, `${place.id} description`).toHaveCount(1);
    await expect(description, `${place.id} description visible`).toBeVisible();
    await expect(description, `${place.id} description text`).toHaveText(place.description);
    await expect(
      item.locator(".place-meta, .place-category, .place-area"),
      `${place.id} removes category/area meta line`
    ).toHaveCount(0);

    if ((place.notes ?? "").trim() !== "") {
      await expect(item.locator(".place-notes"), `${place.id} notes`).toHaveText(place.notes ?? "");
    }

    if (place.website) {
      const website = item.locator(".place-website");
      await expect(website, `${place.id} website link`).toBeVisible();
      await expect(website).toHaveAttribute("href", place.website);
      await expect(website).toHaveAttribute("target", "_blank");
      expect((await website.getAttribute("rel")) ?? "", `${place.id} website rel`).toContain(
        "noreferrer"
      );
      expect(
        (await website.getAttribute("aria-label")) ?? "",
        `${place.id} website accessible name`
      ).toContain(`${place.name} website`);
    }

    const mapsLink = item.locator(".place-maps-link");
    await expect(mapsLink).toHaveCount(1);
    await expect(mapsLink).toBeVisible();
    await expect(mapsLink).toHaveAttribute("href", place.googleMapsUrl);
    await expect(mapsLink).toHaveAttribute("target", "_blank");
    expect((await mapsLink.getAttribute("rel")) ?? "", `${place.id} maps link rel`).toContain(
      "noreferrer"
    );
    expect(
      (await mapsLink.getAttribute("aria-label")) ?? "",
      `${place.id} maps link accessible name`
    ).toContain(`${place.name} on Google Maps`);
  }

  const renderedNames = (await page.locator(".place-select").allTextContents()).map((name) =>
    name.trim()
  );
  for (const place of seedPlaces) {
    expect(renderedNames, `${place.name} appears in grouped list`).toContain(place.name);
  }

  const taggedPlace = seedPlaces.find((place) => place.tags.length > 0);
  expect(taggedPlace, "seed data has at least one tagged place").toBeDefined();
  if (taggedPlace) {
    const taggedItem = page.locator(`.place-item[data-place-id="${taggedPlace.id}"]`);
    await expect(taggedItem).toHaveCount(1);
    const tagTexts = (await taggedItem.locator(".place-tags li").allTextContents()).map((tag) =>
      tag.trim()
    );
    expect(tagTexts, `${taggedPlace.id} tag list`).toEqual(taggedPlace.tags);
  }

  await expectAreaHierarchy(page, "static area list");
  await expectNoAreaIndentation(page, "static area list");

  const headerStyles = await page.evaluate(() => {
    const readHeading = (level: "h2" | "h3" | "h4") => {
      const heading = document.querySelector<HTMLElement>(
        `[data-places-list] ${level}.places-group-title`
      );
      if (!heading) return null;
      const style = getComputedStyle(heading);
      const glyph = heading.querySelector<HTMLElement>(".places-group-glyph");
      const glyphRect = glyph?.getBoundingClientRect();
      return {
        fontSize: Number.parseFloat(style.fontSize),
        fontWeight: Number.parseInt(style.fontWeight, 10),
        color: style.color,
        marginTop: Number.parseFloat(style.marginTop),
        marginBottom: Number.parseFloat(style.marginBottom),
        glyphWidth: glyphRect?.width ?? 0,
        glyphHeight: glyphRect?.height ?? 0
      };
    };
    return {
      country: readHeading("h2"),
      city: readHeading("h3"),
      suburb: readHeading("h4")
    };
  });

  expect(headerStyles.country, "country heading computed styles").not.toBeNull();
  expect(headerStyles.city, "city heading computed styles").not.toBeNull();
  expect(headerStyles.suburb, "suburb heading computed styles").not.toBeNull();
  if (headerStyles.country && headerStyles.city && headerStyles.suburb) {
    const country = headerStyles.country;
    const city = headerStyles.city;
    const suburb = headerStyles.suburb;

    expect(
      country.fontSize,
      "country heading font size is at least city size"
    ).toBeGreaterThanOrEqual(city.fontSize);
    expect(
      city.fontSize,
      "city heading font size is at least suburb size"
    ).toBeGreaterThanOrEqual(suburb.fontSize);
    expect(country.fontSize, "country heading larger than suburb heading").toBeGreaterThan(
      suburb.fontSize
    );

    expect(
      country.fontWeight,
      "country heading weight is at least city weight"
    ).toBeGreaterThanOrEqual(city.fontWeight);
    expect(
      city.fontWeight,
      "city heading weight is at least suburb weight"
    ).toBeGreaterThanOrEqual(suburb.fontWeight);
    expect(
      new Set([country.fontWeight, city.fontWeight, suburb.fontWeight]).size,
      "heading font weights vary across levels"
    ).toBeGreaterThan(1);

    expect(suburb.color, "suburb heading differs from country ink colour").not.toBe(
      country.color
    );
    expect(suburb.color, "suburb heading differs from city ink colour").not.toBe(
      city.color
    );

    const countryGlyphSize = Math.max(country.glyphWidth, country.glyphHeight);
    const cityGlyphSize = Math.max(city.glyphWidth, city.glyphHeight);
    expect(cityGlyphSize, "city glyph has rendered size").toBeGreaterThan(0);
    expect(countryGlyphSize, "country glyph is larger than city glyph").toBeGreaterThan(
      cityGlyphSize
    );

    expect(suburb.marginTop, "suburb heading top spacing").toBeGreaterThanOrEqual(8);
    expect(suburb.marginBottom, "suburb heading bottom spacing").toBeGreaterThanOrEqual(6);
  }

  await expect(page.locator("[data-profile-card]")).toHaveCount(0);
});

test("WEB-PLACES-002: renders a visit place with notes, website and accessible link names", async ({ page }) => {
  const note = "Injected visit note for testing.";
  await page.route("**/places*", async (route) => {
    const request = route.request();
    if (
      request.resourceType() === "document" &&
      new URL(request.url()).pathname === "/places"
    ) {
      const response = await route.fetch();
      let body = await response.text();
      const selectMatch = body.match(
        /<button\b[^>]*\bplace-select\b[^>]*>([\s\S]*?)<\/button>/
      );
      const placeName = (selectMatch?.[1] ?? "")
        .replace(/<[^>]+>/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&#x27;/g, "'")
        .replace(/&nbsp;/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (placeName === "") {
        throw new Error("could not find first place name in /places document");
      }
      const attrPlaceName = placeName
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
      const insertion = `<p class="place-notes">${note}</p><a class="place-website" href="https://example.com/" target="_blank" rel="noreferrer" aria-label="${attrPlaceName} website">Website</a>`;
      const cardMatch = body.match(/<article\b[^>]*\bclass="[^"]*\bplace-card\b[^"]*"[^>]*>/);
      const cardIndex = cardMatch?.index ?? -1;
      const mapsClassIndex = body.indexOf("place-maps-link", cardIndex);
      const anchorStart = body.lastIndexOf("<a", mapsClassIndex);
      if (cardIndex < 0 || mapsClassIndex < 0 || anchorStart < cardIndex) {
        throw new Error("could not find first place card fields in /places document");
      }
      body = body.slice(0, anchorStart) + insertion + body.slice(anchorStart);
      await route.fulfill({ response, body });
      return;
    }
    await route.continue();
  });

  await gotoReady(page, "/places");
  const firstItem = page.locator(".place-item").first();
  await expect(firstItem, "first place item exists").toHaveCount(1);
  const placeName = ((await firstItem.locator(".place-select").textContent()) ?? "").trim();
  expect(placeName.length, "first place name").toBeGreaterThan(0);
  const firstSeed = seedPlaces.find((place) => place.name === placeName);
  expect(firstSeed, "first rendered list place exists in seed data").toBeDefined();

  await expect(
    firstItem.locator(".place-meta, .place-category, .place-area"),
    "list removes category and area meta"
  ).toHaveCount(0);
  await expect(firstItem.locator(".place-notes"), "injected notes").toHaveText(note);
  if (firstSeed) {
    await expect(firstItem.locator(".place-description"), "list description").toHaveText(
      firstSeed.description
    );
  }

  const website = firstItem.locator(".place-website");
  await expect(website, "injected website link").toBeVisible();
  await expect(website).toHaveAttribute("href", "https://example.com/");
  await expect(website).toHaveAttribute("target", "_blank");
  expect((await website.getAttribute("rel")) ?? "", "injected website rel").toContain(
    "noreferrer"
  );
  expect(
    (await website.getAttribute("aria-label")) ?? "",
    "injected website accessible name"
  ).toContain(`${placeName} website`);

  const mapsLink = firstItem.locator(".place-maps-link");
  expect(
    (await mapsLink.getAttribute("aria-label")) ?? "",
    "injected maps link accessible name"
  ).toContain(`${placeName} on Google Maps`);

  if (firstSeed) {
    await firstItem.locator(".place-select").click();
    await expectPopupContent(page, firstSeed);
  }
});

test("WEB-PLACES-002: keeps the grouped list, fallback message and Google Maps links usable without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const noJsPage = await context.newPage();
  try {
    await noJsPage.setViewportSize({ width: 390, height: 844 });
    const response = await noJsPage.goto("/places");
    expect(response?.status()).toBe(200);

    const controls = noJsPage.locator("[data-places-controls]");
    await expect(controls).toHaveCount(1);
    expect(
      await controls.evaluate(
        (element) => element.hasAttribute("hidden") && getComputedStyle(element).display === "none"
      ),
      "controls form is hidden without JavaScript"
    ).toBe(true);
    await expect(controls).toBeHidden();

    const selectButtons = noJsPage.locator(".place-select");
    await expect(selectButtons).toHaveCount(seedPlaces.length);
    expect(
      await selectButtons.evaluateAll((elements) =>
        elements.every(
          (element) =>
            element.hasAttribute("hidden") && getComputedStyle(element).display === "none"
        )
      ),
      "place select buttons are hidden without JavaScript"
    ).toBe(true);

    await expect(noJsPage.locator(".place-item")).toHaveCount(seedPlaces.length);
    for (const place of seedPlaces) {
      const link = noJsPage.locator(
        `.place-item[data-place-id="${place.id}"] .place-name-link`
      );
      await expect(link, `${place.id} fallback name link`).toHaveCount(1);
      await expect(link, `${place.id} fallback name link visible`).toBeVisible();
      await expect(link).toHaveText(place.name);
      await expect(link).toHaveAttribute("href", /^https:\/\/www\.google\.com\/maps\//);
      await expect(link).toHaveAttribute("target", "_blank");
      expect((await link.getAttribute("rel")) ?? "", `${place.id} fallback link rel`).toContain(
        "noreferrer"
      );
      await expect(
        noJsPage.locator(`.place-item[data-place-id="${place.id}"] .place-card > .place-address`),
        `${place.id} fallback street address`
      ).toHaveText(place.address);
    }

    const fallback = noJsPage.locator("[data-places-map-fallback]");
    await expect(fallback).toBeVisible();
    await expect(fallback).toContainText("interactive map needs JavaScript");

    await expectAreaHierarchy(noJsPage, "no-JS area list");
    const noJsHeadings = noJsPage.locator("[data-places-list] .places-group-title");
    expect(
      await noJsHeadings.evaluateAll((elements) => {
        if (elements.length === 0) return false;
        return elements.every((element) => {
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return (
            rect.width > 0 &&
            rect.height > 0 &&
            style.display !== "none" &&
            style.visibility !== "hidden"
          );
        });
      }),
      "nested list headings are visible without JavaScript"
    ).toBe(true);
    const noJsGlyphs = noJsPage.locator("[data-places-list] .places-group-glyph");
    expect(await noJsGlyphs.count(), "country/city glyphs without JavaScript").toBeGreaterThan(0);
    expect(
      await noJsGlyphs.evaluateAll((elements) =>
        elements.every((element) => {
          const rect = element.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        })
      ),
      "glyphs visible without JavaScript"
    ).toBe(true);
    await expect(noJsPage.locator("[data-places-list] h4 .places-group-glyph")).toHaveCount(0);
    await expect(
      noJsPage.locator(
        ".place-item .place-meta, .place-item .place-category, .place-item .place-area"
      ),
      "no category/area meta line without JavaScript"
    ).toHaveCount(0);

    await expect(noJsPage.locator(".leaflet-container")).toHaveCount(0);
    await expect(noJsPage.locator("[data-profile-card]")).toHaveCount(0);
    await expect(noJsPage.locator("html"), "no-JS page has no active sheet state").not.toHaveAttribute(
      "data-places-sheet",
      "active"
    );
    await expect(noJsPage.locator("footer.site-footer"), "no-JS footer remains visible").toBeVisible();
    const noJsLayout = await noJsPage.evaluate(() => {
      const box = (selector: string) => {
        const element = document.querySelector<HTMLElement>(selector);
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom, height: rect.height };
      };
      return {
        stage: box(".places-map-stage"),
        sidebar: box(".places-sidebar"),
        footer: box(".site-footer")
      };
    });
    expect(noJsLayout.stage, "no-JS map stage box").not.toBeNull();
    expect(noJsLayout.sidebar, "no-JS sidebar box").not.toBeNull();
    expect(noJsLayout.footer, "no-JS footer box").not.toBeNull();
    if (noJsLayout.stage && noJsLayout.sidebar && noJsLayout.footer) {
      expect(noJsLayout.stage.height, "no-JS map remains a 50vh band").toBeCloseTo(
        Math.max(844 * 0.5, 320),
        0
      );
      expect(
        noJsLayout.sidebar.top,
        "no-JS sidebar flows below the map"
      ).toBeGreaterThanOrEqual(noJsLayout.stage.bottom - 1);
      expect(
        noJsLayout.footer.top,
        "no-JS footer follows the flowing sidebar"
      ).toBeGreaterThanOrEqual(noJsLayout.sidebar.bottom - 1);
    }
  } finally {
    await context.close();
  }
});

test("WEB-PLACES-002: keeps the desktop map fallback clear of the sidebar without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const noJsPage = await context.newPage();
  try {
    for (const [width, height] of [
      [1024, 768],
      [1440, 900]
    ] as const) {
      await noJsPage.setViewportSize({ width, height });
      const response = await noJsPage.goto("/places");
      expect(response?.status(), `/places at ${width}px`).toBe(200);

      const fallback = noJsPage.locator("[data-places-map-fallback]");
      const sidebar = noJsPage.locator(".places-sidebar");
      await expect(fallback, `${width}px fallback visible`).toBeVisible();
      await expect(sidebar, `${width}px sidebar visible`).toBeVisible();

      const fallbackBox = await fallback.boundingBox();
      const sidebarBox = await sidebar.boundingBox();
      expect(fallbackBox, `${width}px fallback box`).not.toBeNull();
      expect(sidebarBox, `${width}px sidebar box`).not.toBeNull();
      if (!fallbackBox || !sidebarBox) continue;

      expect(
        fallbackBox.x,
        `${width}px fallback clears sidebar horizontally`
      ).toBeGreaterThanOrEqual(sidebarBox.x + sidebarBox.width - 1);
      expect(fallbackBox.x, `${width}px fallback inside viewport left`).toBeGreaterThanOrEqual(0);
      expect(
        fallbackBox.x + fallbackBox.width,
        `${width}px fallback inside viewport right`
      ).toBeLessThanOrEqual(width + 1);
      expect(fallbackBox.y, `${width}px fallback inside viewport top`).toBeGreaterThanOrEqual(0);
      expect(
        fallbackBox.y + fallbackBox.height,
        `${width}px fallback inside viewport bottom`
      ).toBeLessThanOrEqual(height + 1);
    }
  } finally {
    await context.close();
  }
});

test("WEB-PLACES-003: searches, filters and groups the list live with counts and empty state", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoReady(page, "/places");

  const search = page.locator('[data-places-controls] input[name="q"]');
  const categorySelect = page.locator('[data-places-controls] select[name="category"]');
  const tagSelect = page.locator('[data-places-controls] select[name="tag"]');
  const groupSelect = page.locator('[data-places-controls] select[name="group"]');
  const count = page.locator("[data-places-count]");
  const emptyState = page.locator("[data-places-empty]");
  const topClear = page.locator("[data-places-controls] [data-places-clear]");
  const emptyClear = page.locator("[data-places-empty] [data-places-clear]");
  const filtersToggle = page.locator("[data-places-filters-toggle]");
  const filtersPanel = page.locator("[data-places-filters-panel]");

  expect(seedPlaces.length).toBeGreaterThan(0);
  const total = seedPlaces.length;

  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(seedPlaces));
  await expect(count).toHaveText(countText(total, total));
  await expect(topClear).toBeDisabled();
  expect(new URL(page.url()).search).toBe("");
  await expect(search, "search stays visible while filters collapsed").toBeVisible();
  await expect(count, "count stays visible while filters collapsed").toBeVisible();
  await expect(filtersToggle).toHaveAttribute("aria-expanded", "false");
  await expect(filtersPanel).toBeHidden();

  const taggedPlace = seedPlaces.find((place) => place.tags.length > 0);
  expect(taggedPlace, "seed data has at least one tagged place").toBeDefined();
  if (!taggedPlace) return;
  const firstTag = taggedPlace.tags[0] ?? "";
  expect(firstTag).not.toBe("");

  await search.fill(firstTag);
  const expectedForTag = filteredSeedPlaces({ query: firstTag });
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(expectedForTag));
  await expect(count).toHaveText(countText(expectedForTag.length, total));
  await expect(topClear).toBeEnabled();
  await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBe(firstTag);
  await expect(filtersToggle, "typing search does not auto-open filters").toHaveAttribute(
    "aria-expanded",
    "false"
  );
  await expect(filtersPanel).toBeHidden();

  await openFilters(page);
  await topClear.click();
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(seedPlaces));
  await expect(topClear).toBeDisabled();
  await expect.poll(() => new URL(page.url()).search).toBe("");

  await search.fill("eat");
  const expectedForCategoryWord = filteredSeedPlaces({ query: "eat" });
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(expectedForCategoryWord));
  await expect(count).toHaveText(countText(expectedForCategoryWord.length, total));
  await topClear.click();
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(seedPlaces));

  await categorySelect.selectOption("visit");
  const visitExpected = filteredSeedPlaces({ category: "visit" });
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(visitExpected));
  await expect(count).toHaveText(countText(visitExpected.length, total));
  if (visitExpected.length === 0) {
    await expect(emptyState).toBeVisible();
  } else {
    await expect(emptyState).toBeHidden();
  }
  await expect.poll(() => new URL(page.url()).searchParams.get("category")).toBe("visit");

  await (visitExpected.length === 0 ? emptyClear : topClear).click();
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(seedPlaces));
  await expect(emptyState).toBeHidden();
  await expect(categorySelect).toHaveValue("");
  await expect(search).toHaveValue("");
  await expect.poll(() => new URL(page.url()).search).toBe("");
  await expect(topClear).toBeDisabled();

  await categorySelect.selectOption("eat");
  const eatExpected = filteredSeedPlaces({ category: "eat" });
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(eatExpected));
  await expect(count).toHaveText(countText(eatExpected.length, total));
  await topClear.click();
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(seedPlaces));

  const firstPlace = seedPlaces[0];
  const cityKey = `${slugify(firstPlace.country)}.${slugify(firstPlace.city)}`;
  const cityLabel = await selectArea(page, cityKey);
  expect(cityLabel, "city area picker label").toBe(
    `${firstPlace.country} / ${firstPlace.city}`
  );
  const areaExpected = filteredSeedPlaces({ area: cityKey });
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(areaExpected));
  await expect(count).toHaveText(countText(areaExpected.length, total));
  await expectAreaHierarchy(page, "area-filtered grouping", areaExpected);
  await topClear.click();
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(seedPlaces));

  await tagSelect.selectOption(firstTag);
  const tagExpected = filteredSeedPlaces({ tag: firstTag });
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(tagExpected));
  await expect(count).toHaveText(countText(tagExpected.length, total));
  await expectAreaHierarchy(page, "tag-filtered grouping", tagExpected);
  await expectNoAreaIndentation(page, "tag-filtered grouping");
  await topClear.click();
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(seedPlaces));

  const combinedArea = areaKey(taggedPlace);
  await categorySelect.selectOption(taggedPlace.category);
  await selectArea(page, combinedArea);
  await tagSelect.selectOption(firstTag);
  await search.fill(firstTag);
  const combinedExpected = filteredSeedPlaces({
    query: firstTag,
    category: taggedPlace.category,
    area: combinedArea,
    tag: firstTag
  });
  expect(placeIds(combinedExpected)).toContain(taggedPlace.id);
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(combinedExpected));
  await expect(count).toHaveText(countText(combinedExpected.length, total));
  await topClear.click();
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(seedPlaces));

  const groupHeadings = page.locator("[data-places-list] .places-group-title");
  expect(await groupHeadings.count(), "default area grouping has headings").toBeGreaterThan(0);
  await expectAreaHierarchy(page, "default area grouping");
  await expectNoAreaIndentation(page, "default area grouping");

  await groupSelect.selectOption("category");
  const expectedCategoryLabels = [
    ...(seedPlaces.some((place) => place.category === "eat") ? ["Eat"] : []),
    ...(seedPlaces.some((place) => place.category === "visit") ? ["Visit"] : [])
  ];
  await expect(groupHeadings).toHaveText(expectedCategoryLabels);
  expect(
    await page.locator("[data-places-list] h2.places-group-title").count(),
    "category headings are h2"
  ).toBe(expectedCategoryLabels.length);
  await expect(page.locator("[data-places-list] h3, [data-places-list] h4")).toHaveCount(0);
  await expect(page.locator("[data-places-list] .places-group-glyph")).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).search).toBe("?group=category");

  await groupSelect.selectOption("none");
  await expect(page.locator("[data-places-list] h2, [data-places-list] h3, [data-places-list] h4")).toHaveCount(0);
  await expect(page.locator("[data-places-list] .places-group-glyph")).toHaveCount(0);
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(seedPlaces));
  await expect.poll(() => new URL(page.url()).search).toBe("?group=none");

  await search.fill("zzzz-no-match-zzzz");
  await expect.poll(() => visibleItemIds(page)).toEqual([]);
  await expect(emptyState).toBeVisible();
  await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBe("zzzz-no-match-zzzz");

  await emptyClear.click();
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(seedPlaces));
  await expect(emptyState).toBeHidden();
  await expect(groupSelect).toHaveValue("none");
  await expect(search).toHaveValue("");
  await expect(categorySelect).toHaveValue("");
  await expect(page.locator("[data-places-area-trigger] [data-places-area-value]")).toHaveText(
    "All areas"
  );
  await expect(tagSelect).toHaveValue("");
  await expect.poll(() => new URL(page.url()).search).toBe("?group=none");

  await gotoReady(page, "/places");
  await page.evaluate(() => {
    (window as unknown as Record<string, unknown>).__placesEnterMarker = "alive";
  });
  await search.fill(firstTag);
  await search.press("Enter");
  await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBe(firstTag);
  const expectedAfterEnter = filteredSeedPlaces({ query: firstTag });
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(expectedAfterEnter));
  const markerValue = await page.evaluate(
    () => (window as unknown as Record<string, unknown>).__placesEnterMarker ?? null
  );
  expect(markerValue).toBe("alive");
});

test("WEB-PLACES-003: collapses filter controls and presents a keyboard-accessible hierarchical area picker", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoReady(page, "/places");

  const toggle = page.locator("[data-places-filters-toggle]");
  const panel = page.locator("[data-places-filters-panel]");
  const search = page.locator('[data-places-controls] input[name="q"]');
  const count = page.locator("[data-places-count]");
  const total = seedPlaces.length;

  await expect(toggle, "filters toggle visible").toBeVisible();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toBeHidden();
  expect(await panel.evaluate((element) => element.hasAttribute("hidden"))).toBe(true);
  await expect(search, "search visible while filters collapsed").toBeVisible();
  await expect(count, "count visible while filters collapsed").toBeVisible();

  const taggedPlace = seedPlaces.find((place) => place.tags.length > 0);
  expect(taggedPlace, "seed data has a tagged place").toBeDefined();
  if (!taggedPlace) return;
  const query = taggedPlace.tags[0] ?? "";
  await search.fill(query);
  const queryExpected = filteredSeedPlaces({ query });
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(queryExpected));
  await expect(count).toHaveText(countText(queryExpected.length, total));
  await expect(toggle, "typing query keeps panel collapsed").toHaveAttribute(
    "aria-expanded",
    "false"
  );
  await expect(panel).toBeHidden();

  await gotoReady(page, `/places?q=${encodeURIComponent(query)}`);
  await expect(search).toHaveValue(query);
  await expect(toggle, "q URL alone does not open filters").toHaveAttribute(
    "aria-expanded",
    "false"
  );
  await expect(panel).toBeHidden();
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(queryExpected));

  await gotoReady(page, "/places?category=eat");
  await expect(toggle, "category URL auto-opens filters").toHaveAttribute("aria-expanded", "true");
  await expect(panel).toBeVisible();
  await expect(page.locator('[data-places-controls] select[name="category"]')).toHaveValue("eat");

  await gotoReady(page, "/places?group=category");
  await expect(toggle, "group URL auto-opens filters").toHaveAttribute("aria-expanded", "true");
  await expect(panel).toBeVisible();
  await expect(page.locator('[data-places-controls] select[name="group"]')).toHaveValue("category");

  await gotoReady(page, "/places");
  await openFilters(page);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(panel).toBeVisible();

  await expect(page.locator("#places-area-label")).toHaveText("Area");
  const ordered = orderedSeedPlaces();
  const first = ordered[0];
  expect(first, "seed data has a first place").toBeDefined();
  if (!first) return;
  const country = first.country;
  const city = first.city;
  const suburb = first.suburb;
  const countryKey = slugify(country);
  const cityKey = `${countryKey}.${slugify(city)}`;
  const suburbKey = `${cityKey}.${slugify(suburb)}`;

  const trigger = page.locator("[data-places-area-trigger]");
  const popover = page.locator("[data-places-area-popover]");
  const triggerValue = trigger.locator("[data-places-area-value]");
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toHaveAttribute("aria-controls", "places-area-popover");
  await expect(popover).toHaveAttribute("id", "places-area-popover");
  await expect(popover).toBeHidden();
  await expect(triggerValue).toHaveText("All areas");

  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(popover).toBeVisible();
  const allAreasRadio = popover.locator(
    'input[type="radio"][name="area"][data-places-area-option][value=""]'
  );
  await expect(allAreasRadio).toBeVisible();
  await expect(allAreasRadio).toBeChecked();
  await expect(allAreasRadio).toHaveAttribute("data-area-label", "All areas");
  const countryRadio = popover.locator(
    `input[type="radio"][name="area"][data-places-area-option][value="${countryKey}"]`
  );
  await expect(countryRadio).toBeVisible();
  await expect(countryRadio).toHaveAttribute("data-area-label", country);
  const countryExpand = popover
    .locator(
      `button[data-area-expand][aria-label="Expand ${country}"], button[data-area-expand][aria-label="Collapse ${country}"]`
    )
    .first();
  await expect(countryExpand).toHaveAttribute("aria-expanded", "false");
  await expect(countryExpand).toHaveAttribute("aria-label", `Expand ${country}`);
  const cityRadio = popover.locator(
    `input[type="radio"][name="area"][data-places-area-option][value="${cityKey}"]`
  );
  await expect(cityRadio).toBeHidden();

  await countryExpand.click();
  await expect(countryExpand).toHaveAttribute("aria-expanded", "true");
  await expect(countryExpand).toHaveAttribute("aria-label", `Collapse ${country}`);
  await expect(cityRadio).toBeVisible();
  await expect(cityRadio).toHaveAttribute("data-area-label", `${country} / ${city}`);

  const cityExpand = popover
    .locator(
      `button[data-area-expand][aria-label="Expand ${city}"], button[data-area-expand][aria-label="Collapse ${city}"]`
    )
    .first();
  await expect(cityExpand).toBeVisible();
  await cityExpand.click();
  await expect(cityExpand).toHaveAttribute("aria-expanded", "true");
  await expect(cityExpand).toHaveAttribute("aria-label", `Collapse ${city}`);
  const suburbRadio = popover.locator(
    `input[type="radio"][name="area"][data-places-area-option][value="${suburbKey}"]`
  );
  await expect(suburbRadio).toBeVisible();
  await expect(suburbRadio).toHaveAttribute(
    "data-area-label",
    `${country} / ${city} / ${suburb}`
  );

  await cityRadio.check();
  await expect(popover).toBeHidden();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger, "selecting area returns focus to trigger").toBeFocused();
  await expect(triggerValue).toHaveText(`${country} / ${city}`);
  await expect.poll(() => new URL(page.url()).searchParams.get("area")).toBe(cityKey);
  const expectedCity = filteredSeedPlaces({ area: cityKey });
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(expectedCity));
  await expect(count).toHaveText(countText(expectedCity.length, total));

  await trigger.click();
  await expect(popover).toBeVisible();
  await expect(cityRadio, "reopening expands checked ancestors").toBeVisible();
  await expect(cityRadio).toBeChecked();
  await allAreasRadio.check();
  await expect(popover).toBeHidden();
  await expect(triggerValue).toHaveText("All areas");
  await expect.poll(() => new URL(page.url()).searchParams.get("area")).toBeNull();
  await expect(trigger).toBeFocused();
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(seedPlaces));

  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(popover, "Enter on trigger opens popover").toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(popover, "Escape closes popover").toBeHidden();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger, "Escape returns focus to trigger").toBeFocused();

  await page.keyboard.press("Enter");
  await expect(popover).toBeVisible();
  const keyboardCountryExpand = popover
    .locator(
      `button[data-area-expand][aria-label="Expand ${country}"], button[data-area-expand][aria-label="Collapse ${country}"]`
    )
    .first();
  await expect(keyboardCountryExpand).toBeVisible();
  if ((await keyboardCountryExpand.getAttribute("aria-expanded")) === "true") {
    await keyboardCountryExpand.click();
  }
  await expect(
    keyboardCountryExpand,
    "country branch is collapsed before keyboard expansion"
  ).toHaveAttribute("aria-expanded", "false");
  await keyboardCountryExpand.focus();
  await page.keyboard.press(" ");
  await expect(keyboardCountryExpand, "Space on expand button expands").toHaveAttribute(
    "aria-expanded",
    "true"
  );
  await expect(keyboardCountryExpand).toHaveAttribute("aria-label", `Collapse ${country}`);
  await page.keyboard.press("Enter");
  await expect(keyboardCountryExpand, "Enter on expand button collapses").toHaveAttribute(
    "aria-expanded",
    "false"
  );
  await keyboardCountryExpand.click();

  const keyboardCountryRadio = popover.locator(
    `input[type="radio"][name="area"][data-places-area-option][value="${countryKey}"]`
  );
  await expect(keyboardCountryRadio).toBeVisible();
  await keyboardCountryRadio.focus();
  await page.keyboard.press(" ");
  await expect(popover, "Space on radio selects and closes popover").toBeHidden();
  await expect(triggerValue).toHaveText(country);
  await expect.poll(() => new URL(page.url()).searchParams.get("area")).toBe(countryKey);
  await expect(trigger).toBeFocused();

  await trigger.click();
  await expect(popover).toBeVisible();
  await page.locator(".places-title").click();
  await expect(popover, "click outside closes popover").toBeHidden();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
});

test("WEB-PLACES-003: aligns area tree choices and expand buttons on one row with separate targets", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoReady(page, "/places");
  await openFilters(page);

  const trigger = page.locator("[data-places-area-trigger]");
  await trigger.click();
  const popover = page.locator("[data-places-area-popover]");
  await expect(popover).toBeVisible();

  const ordered = orderedSeedPlaces();
  const first = ordered[0];
  expect(first, "seed data has a first place").toBeDefined();
  if (!first) return;
  const country = first.country;
  const countryKey = slugify(country);
  const cityKey = `${countryKey}.${slugify(first.city)}`;
  const countryExpand = popover.locator(
    `button[data-area-expand][data-area-name="${country}"]`
  );
  await expect(countryExpand).toBeVisible();
  await expect(countryExpand).toHaveAttribute("aria-expanded", "false");
  await expect(countryExpand).toHaveAttribute("aria-label", `Expand ${country}`);
  const cityRadio = popover.locator(
    `input[type="radio"][name="area"][data-places-area-option][value="${cityKey}"]`
  );
  await expect(cityRadio).toBeHidden();
  await countryExpand.click();
  await expect(countryExpand).toHaveAttribute("aria-expanded", "true");
  await expect(countryExpand).toHaveAttribute("aria-label", `Collapse ${country}`);
  await expect(cityRadio).toBeVisible();

  const rowGeometry = await page.evaluate(() => {
    const popoverElement = document.querySelector("[data-places-area-popover]");
    if (!popoverElement) return null;
    const isVisible = (element: HTMLElement) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.display !== "none" &&
        style.visibility !== "hidden"
      );
    };
    const buttons = Array.from(
      popoverElement.querySelectorAll<HTMLElement>("button[data-area-expand]")
    ).filter(isVisible);
    const rows = buttons.map((button) => {
      let row: HTMLElement | null = button.parentElement;
      while (
        row &&
        row !== popoverElement &&
        !row.querySelector<HTMLElement>(".places-area-choice")
      ) {
        row = row.parentElement;
      }
      const choice = row?.querySelector<HTMLElement>(".places-area-choice") ?? null;
      const buttonRect = button.getBoundingClientRect();
      const choiceRect = choice?.getBoundingClientRect() ?? null;
      return {
        hasRowChoice: Boolean(row && choice && row.contains(choice)),
        buttonInsideChoice: Boolean(choice?.contains(button)),
        buttonInsideLabel: Boolean(button.closest("label")),
        buttonLeft: buttonRect.left,
        buttonCenterY: (buttonRect.top + buttonRect.bottom) / 2,
        choiceRight: choiceRect?.right ?? null,
        choiceCenterY: choiceRect ? (choiceRect.top + choiceRect.bottom) / 2 : null
      };
    });
    const allAreasRadio = popoverElement.querySelector<HTMLElement>(
      'input[type="radio"][name="area"][data-places-area-option][value=""]'
    );
    let allAreasRow: HTMLElement | null = allAreasRadio?.parentElement ?? null;
    while (
      allAreasRow &&
      allAreasRow !== popoverElement &&
      !allAreasRow.querySelector<HTMLElement>(".places-area-choice")
    ) {
      allAreasRow = allAreasRow.parentElement;
    }
    return {
      rows,
      allAreasHasChoice: Boolean(allAreasRow?.querySelector(".places-area-choice")),
      allAreasExpandCount: allAreasRow
        ? allAreasRow.querySelectorAll("[data-area-expand]").length
        : -1
    };
  });

  expect(rowGeometry, "area row geometry snapshot").not.toBeNull();
  expect(rowGeometry?.rows.length ?? 0, "visible expand buttons measured").toBeGreaterThan(0);
  for (const row of rowGeometry?.rows ?? []) {
    expect(row.hasRowChoice, "expand button shares a row with the area choice").toBe(true);
    expect(row.buttonInsideChoice, "expand button is separate from the choice target").toBe(
      false
    );
    expect(row.buttonInsideLabel, "expand button is not nested inside its label").toBe(false);
    expect(row.choiceCenterY, "choice row center measured").not.toBeNull();
    if (row.choiceCenterY !== null && row.choiceRight !== null) {
      expect(
        Math.abs(row.buttonCenterY - row.choiceCenterY),
        "expand button and choice share the same horizontal row"
      ).toBeLessThanOrEqual(2);
      expect(
        row.buttonLeft,
        "expand button sits at the right end of the row"
      ).toBeGreaterThanOrEqual(row.choiceRight - 1);
    }
  }
  expect(rowGeometry?.allAreasHasChoice, "All areas row has a choice").toBe(true);
  expect(rowGeometry?.allAreasExpandCount, "All areas row has no expand button").toBe(0);

  const countryRadio = popover.locator(
    `input[type="radio"][name="area"][data-places-area-option][value="${countryKey}"]`
  );
  await expect(countryRadio).toBeVisible();
  await expect(countryRadio).not.toBeChecked();
  const countryChoice = popover.locator(`.places-area-choice:has(input[value="${countryKey}"])`);
  await expect(countryChoice).toBeVisible();

  await popover.getByText(country, { exact: true }).first().click();
  await expect(countryRadio, "clicking row text selects the radio").toBeChecked();
  await expect(popover).toBeHidden();
  await expect(
    countryExpand,
    "clicking the choice label does not toggle branch expansion"
  ).toHaveAttribute("aria-expanded", "true");

  await trigger.click();
  await expect(popover).toBeVisible();
  await expect(countryRadio).toBeChecked();
  if ((await countryExpand.getAttribute("aria-expanded")) !== "true") {
    await countryExpand.click();
  }
  await expect(countryExpand).toHaveAttribute("aria-expanded", "true");
  await expect(cityRadio).toBeVisible();

  await countryExpand.click();
  await expect(countryExpand).toHaveAttribute("aria-expanded", "false");
  await expect(cityRadio).toBeHidden();
  await expect(countryRadio, "expand toggle does not change the checked radio").toBeChecked();
  await expect(popover, "expand toggle does not close the picker").toBeVisible();

  await countryExpand.click();
  await expect(countryExpand).toHaveAttribute("aria-expanded", "true");
  await expect(cityRadio).toBeVisible();
  await expect(countryRadio).toBeChecked();

  const cityExpand = popover.locator(
    `button[data-area-expand][data-area-name="${first.city}"]`
  );
  await expect(cityExpand).toHaveAttribute("aria-expanded", "false");
  await expect(cityExpand).toHaveAttribute("aria-label", `Expand ${first.city}`);
  await cityRadio.click();
  await expect(cityRadio, "clicking the radio selects the city").toBeChecked();
  await expect(popover).toBeHidden();
  await expect(
    cityExpand,
    "clicking the radio does not toggle branch expansion"
  ).toHaveAttribute("aria-expanded", "false");
  await expect(trigger.locator("[data-places-area-value]")).toHaveText(
    `${country} / ${first.city}`
  );
  await expect.poll(() => new URL(page.url()).searchParams.get("area")).toBe(cityKey);
});

test("WEB-PLACES-004: initialises the OSM map with clustered markers, popups, bounds and list sync", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const tileRequests: string[] = [];
  await page.route("https://tile.openstreetmap.org/**", async (route) => {
    tileRequests.push(route.request().url());
    await route.fulfill({ status: 200, contentType: "image/png", body: TILE_PNG });
  });
  const response = await page.goto("/places");
  expect(response?.status()).toBe(200);
  await expect(page.locator('[data-places-ready="true"]')).toHaveCount(1);
  const mapContainer = page.locator(".leaflet-container");
  await expect(mapContainer).toBeVisible();

  await expect.poll(() => tileRequests.length).toBeGreaterThan(0);
  expect(
    tileRequests.every((url) => url.startsWith("https://tile.openstreetmap.org/")),
    "all tile requests use tile.openstreetmap.org"
  ).toBe(true);

  const attribution = page.locator(".leaflet-control-attribution");
  await expect(attribution).toBeVisible();
  await expect(attribution).toContainText("OpenStreetMap");
  await expect(
    attribution.locator('a[href="https://www.openstreetmap.org/copyright"]')
  ).toHaveCount(1);

  const zoomControl = page.locator(".leaflet-control-zoom");
  await expect(zoomControl).toBeVisible();
  const sidebarBox = await page.locator(".places-sidebar").boundingBox();
  const zoomBox = await zoomControl.boundingBox();
  expect(sidebarBox, "sidebar box").not.toBeNull();
  expect(zoomBox, "zoom control box").not.toBeNull();
  if (sidebarBox && zoomBox) {
    expect(
      zoomBox.x,
      "zoom control sits to the right of the desktop sidebar"
    ).toBeGreaterThan(sidebarBox.x + sidebarBox.width);
  }

  await expect.poll(() => page.locator(".marker-cluster").count()).toBeGreaterThan(0);

  const place = seedPlaces[0];
  const item = page.locator(`.place-item[data-place-id="${place.id}"]`);
  const selectButton = item.locator(".place-select");
  const marker = page.locator(`[data-place-marker-id="${place.id}"]`);
  const popup = page.locator(".leaflet-popup");

  await selectButton.click();
  await expect(item).toHaveClass(/\bis-selected\b/);
  await expect(selectButton).toHaveAttribute("aria-current", "true");
  await expect(page.locator("[data-places-controls] [data-places-clear]")).toBeEnabled();
  await expect.poll(() => new URL(page.url()).searchParams.get("place")).toBe(place.id);
  await expect(marker).toBeVisible();
  const selectedClass = await marker.evaluate(
    (element) =>
      element.classList.contains("place-marker--selected") ||
      Boolean(element.querySelector(".place-marker--selected"))
  );
  expect(selectedClass, "selected marker class").toBe(true);
  await expectPopupContent(page, place);
  await expect(popup.locator(".place-name button, .place-name a")).toHaveCount(0);
  const popupMaps = popup.locator(".place-maps-link");
  await expect(popupMaps).toHaveCount(1);
  await expect(popupMaps).toHaveAttribute("href", place.googleMapsUrl);
  await expect(popupMaps).toHaveAttribute("target", "_blank");
  expect((await popupMaps.getAttribute("rel")) ?? "", "popup maps link rel").toContain(
    "noreferrer"
  );

  await popup.locator(".leaflet-popup-close-button").click();
  await expect(item).not.toHaveClass(/\bis-selected\b/);
  await expect(selectButton).not.toHaveAttribute("aria-current", "true");
  await expect.poll(() => new URL(page.url()).searchParams.get("place")).toBeNull();
  await expect(page.locator(".leaflet-popup")).toHaveCount(0);

  await marker.click();
  await expect(item).toHaveClass(/\bis-selected\b/);
  await expect(selectButton).toHaveAttribute("aria-current", "true");
  await expect.poll(() => new URL(page.url()).searchParams.get("place")).toBe(place.id);
  await expectPopupContent(page, place);

  const other = seedPlaces.find((candidate) => candidate.id !== place.id);
  expect(other, "seed data has another place").toBeDefined();
  if (!other) return;
  const otherItem = page.locator(`.place-item[data-place-id="${other.id}"]`);
  const otherSelect = otherItem.locator(".place-select");
  const otherMarker = page.locator(`[data-place-marker-id="${other.id}"]`);
  await otherSelect.click();
  await expect(otherItem).toHaveClass(/\bis-selected\b/);
  await expect(otherSelect).toHaveAttribute("aria-current", "true");
  await expect.poll(() => new URL(page.url()).searchParams.get("place")).toBe(other.id);
  await expect(otherMarker).toBeVisible();
  await expectPopupContent(page, other);
  await page.waitForTimeout(300);
  await expect(otherItem).toHaveClass(/\bis-selected\b/);
  await expect(otherSelect).toHaveAttribute("aria-current", "true");
  expect(new URL(page.url()).searchParams.get("place")).toBe(other.id);

  await openFilters(page);
  await page.locator("[data-places-controls] [data-places-clear]").click();
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(seedPlaces));
  await expect(page.locator(".place-item.is-selected")).toHaveCount(0);
  await expect(page.locator('.place-select[aria-current="true"]')).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).searchParams.get("place")).toBeNull();

  const uniqueTagEntry = seedPlaces
    .flatMap((candidate) => candidate.tags.map((tag) => ({ tag, place: candidate })))
    .find(({ tag }) => filteredSeedPlaces({ tag }).length === 1);
  expect(uniqueTagEntry, "seed data has a uniquely tagged place").toBeDefined();
  if (uniqueTagEntry) {
    const tagSelect = page.locator('[data-places-controls] select[name="tag"]');
    await tagSelect.selectOption(uniqueTagEntry.tag);
    await expect.poll(() => visibleItemIds(page)).toEqual([uniqueTagEntry.place.id]);
    await expect.poll(() => page.locator(".place-marker").count()).toBe(1);
    await expect(
      page.locator(`[data-place-marker-id="${uniqueTagEntry.place.id}"]`)
    ).toBeVisible();
    await expect(page.locator(".marker-cluster")).toHaveCount(0);
  }

  const search = page.locator('[data-places-controls] input[name="q"]');
  await search.fill("zzzz-no-match-zzzz");
  await expect.poll(() => visibleItemIds(page)).toEqual([]);
  await expect.poll(() => page.locator(".place-marker").count()).toBe(0);
  await expect.poll(() => page.locator(".marker-cluster").count()).toBe(0);

  await page.locator("[data-places-controls] [data-places-clear]").click();
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(seedPlaces));
  await expect(page.locator(".place-item.is-selected")).toHaveCount(0);
  await expect(page.locator('.place-select[aria-current="true"]')).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).searchParams.get("place")).toBeNull();
  await expect
    .poll(
      async () =>
        (await page.locator(".marker-cluster").count()) +
        (await page.locator(".place-marker").count())
    )
    .toBeGreaterThan(0);
});

test("WEB-PLACES-004: keeps map bounds, revealed markers and popups clear of the sidebar and zoom control", async ({ page }) => {
  const place = seedPlaces[0];
  expect(place, "seed data has a place").toBeDefined();

  for (const [width, height] of [
    [1024, 768],
    [1440, 900],
    [844, 390],
    [390, 450],
    [568, 320],
    [390, 844],
    [320, 568]
  ] as const) {
    await page.setViewportSize({ width, height });
    await gotoReady(page, "/places");
    await expect
      .poll(() => page.locator(".marker-cluster, .place-marker").count())
      .toBeGreaterThan(0);

    const initial = await page.evaluate(() => {
      const boxOf = (element: Element): Box => {
        const rect = element.getBoundingClientRect();
        return {
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height
        };
      };
      const isVisible = (element: HTMLElement) => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return (
          rect.width > 0 &&
          rect.height > 0 &&
          style.display !== "none" &&
          style.visibility !== "hidden"
        );
      };
      const boxes = (selector: string) =>
        Array.from(document.querySelectorAll<HTMLElement>(selector))
          .filter(isVisible)
          .map(boxOf);
      const single = (selector: string) => {
        const element = document.querySelector<HTMLElement>(selector);
        return element && isVisible(element) ? boxOf(element) : null;
      };
      return {
        clusters: boxes(".marker-cluster"),
        markers: boxes(".place-marker"),
        stage: single(".places-map-stage"),
        sidebar: single(".places-sidebar"),
        attribution: single(".leaflet-control-attribution")
      };
    });

    expect(initial.stage, `${width}px stage box`).not.toBeNull();
    expect(initial.sidebar, `${width}px sidebar box`).not.toBeNull();
    expect(initial.attribution, `${width}px attribution box`).not.toBeNull();
    expect(
      initial.clusters.length + initial.markers.length,
      `${width}px has visible clusters or markers`
    ).toBeGreaterThan(0);
    if (!initial.stage || !initial.sidebar || !initial.attribution) continue;

    const visibleBoxes = [...initial.clusters, ...initial.markers];
    for (const [index, markerBox] of visibleBoxes.entries()) {
      expect(
        insideBounds(markerBox, initial.stage),
        `${width}px marker/cluster ${index} inside stage`
      ).toBe(true);
      expect(
        rectsOverlap(markerBox, initial.attribution),
        `${width}px marker/cluster ${index} clear of attribution`
      ).toBe(false);
      if (width >= 1024) {
        expect(
          markerBox.left,
          `${width}px marker/cluster ${index} clears desktop sidebar`
        ).toBeGreaterThanOrEqual(initial.sidebar.right - 1);
      } else {
        expect(
          markerBox.bottom,
          `${width}px marker/cluster ${index} stays above the half sheet`
        ).toBeLessThanOrEqual(initial.sidebar.top + 1);
      }
    }
    if (width >= 1024) {
      for (const [index, clusterBox] of initial.clusters.entries()) {
        expect(clusterBox.width, `${width}px cluster ${index} touch width`).toBeGreaterThanOrEqual(44);
        expect(clusterBox.height, `${width}px cluster ${index} touch height`).toBeGreaterThanOrEqual(44);
      }
    }

    await gotoReady(page, `/places?place=${encodeURIComponent(place.id)}`);
    const popupLocator = page.locator(".leaflet-popup");
    await expect(popupLocator, `${width}px selected popup visible`).toBeVisible();
    const markerLocator = page.locator(`[data-place-marker-id="${place.id}"]`);
    await expect(markerLocator, `${width}px selected marker visible`).toBeVisible();

    const opened = await page.evaluate((placeId) => {
      const boxOf = (selector: string): Box | null => {
        const element = document.querySelector<HTMLElement>(selector);
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return null;
        return {
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height
        };
      };
      const markerElement = document.querySelector<HTMLElement>(
        `[data-place-marker-id="${placeId}"]`
      );
      return {
        popup: boxOf(".leaflet-popup"),
        marker: boxOf(`[data-place-marker-id="${placeId}"]`),
        markerLayoutWidth: markerElement?.offsetWidth ?? 0,
        markerLayoutHeight: markerElement?.offsetHeight ?? 0,
        zoom: boxOf(".leaflet-control-zoom"),
        attribution: boxOf(".leaflet-control-attribution"),
        sidebar: boxOf(".places-sidebar"),
        stage: boxOf(".places-map-stage"),
        close: boxOf(".leaflet-popup .leaflet-popup-close-button"),
        sheetSnap:
          document.querySelector<HTMLElement>(".places-sidebar")?.dataset.sheetSnap ?? "",
        sheetActive: document.documentElement.dataset.placesSheet === "active"
      };
    }, place.id);

    const popupBox = opened.popup;
    const markerBox = opened.marker;
    const zoomBox = opened.zoom;
    const attributionBox = opened.attribution;
    const sidebarBox = opened.sidebar;
    const stageBox = opened.stage;
    const closeBox = opened.close;
    expect(popupBox, `${width}px revealed popup box`).not.toBeNull();
    expect(markerBox, `${width}px revealed marker box`).not.toBeNull();
    expect(zoomBox, `${width}px zoom box`).not.toBeNull();
    expect(attributionBox, `${width}px attribution box`).not.toBeNull();
    expect(sidebarBox, `${width}px sidebar box`).not.toBeNull();
    expect(stageBox, `${width}px stage box`).not.toBeNull();
    expect(closeBox, `${width}px popup close box`).not.toBeNull();
    if (
      !popupBox ||
      !markerBox ||
      !zoomBox ||
      !attributionBox ||
      !sidebarBox ||
      !stageBox ||
      !closeBox
    ) {
      continue;
    }

    const viewportBox: Box = {
      left: 0,
      right: width,
      top: 0,
      bottom: height,
      width,
      height
    };

    if (width >= 1024) {
      expect(
        markerBox.left,
        `${width}px revealed marker clears sidebar`
      ).toBeGreaterThanOrEqual(sidebarBox.right - 1);
      expect(
        popupBox.left,
        `${width}px revealed popup clears sidebar`
      ).toBeGreaterThanOrEqual(sidebarBox.right - 1);
    } else {
      expect(opened.sheetActive, `${width}px mobile sheet is active`).toBe(true);
      expect(opened.sheetSnap, `${width}px selecting a place keeps the sheet half open`).toBe(
        "half"
      );
      expect(
        markerBox.bottom,
        `${width}px revealed marker stays above the half sheet`
      ).toBeLessThanOrEqual(sidebarBox.top + 1);
      expect(
        popupBox.bottom,
        `${width}px revealed popup stays above the half sheet`
      ).toBeLessThanOrEqual(sidebarBox.top + 1);
    }
    expect(insideBounds(markerBox, stageBox), `${width}px revealed marker inside stage`).toBe(true);
    expect(insideBounds(popupBox, stageBox), `${width}px revealed popup inside stage`).toBe(true);
    expect(insideBounds(markerBox, viewportBox), `${width}px revealed marker inside viewport`).toBe(true);
    expect(insideBounds(popupBox, viewportBox), `${width}px revealed popup inside viewport`).toBe(true);
    expect(
      rectsOverlap(popupBox, zoomBox),
      `${width}px popup does not overlap zoom control`
    ).toBe(false);
    expect(
      rectsOverlap(markerBox, zoomBox),
      `${width}px revealed marker does not overlap zoom control`
    ).toBe(false);
    expect(
      rectsOverlap(popupBox, attributionBox),
      `${width}px popup does not overlap attribution`
    ).toBe(false);
    expect(
      rectsOverlap(markerBox, attributionBox),
      `${width}px revealed marker does not overlap attribution`
    ).toBe(false);
    expect(insideBounds(closeBox, stageBox), `${width}px popup close inside stage`).toBe(true);
    expect(insideBounds(closeBox, viewportBox), `${width}px popup close inside viewport`).toBe(true);
    expect(closeBox.width, `${width}px popup close touch width`).toBeGreaterThanOrEqual(44);
    expect(closeBox.height, `${width}px popup close touch height`).toBeGreaterThanOrEqual(44);
    expect(opened.markerLayoutWidth, `${width}px revealed marker touch width`).toBeGreaterThanOrEqual(44);
    expect(opened.markerLayoutHeight, `${width}px revealed marker touch height`).toBeGreaterThanOrEqual(44);
    if (width === 320 || width === 390) {
      expect(
        popupBox.left,
        `${width}px popup left margin inside map stage`
      ).toBeGreaterThanOrEqual(stageBox.left + 8);
      expect(
        popupBox.right,
        `${width}px popup right margin inside map stage`
      ).toBeLessThanOrEqual(stageBox.right - 8);
    }

    await popupLocator.locator(".leaflet-popup-close-button").click();
    await expect(popupLocator, `${width}px popup closes`).toBeHidden();
    await expect
      .poll(() => new URL(page.url()).searchParams.get("place"))
      .toBeNull();
    await expect(page.locator(".place-item.is-selected"), `${width}px no selected item`).toHaveCount(0);
    await expect(
      page.locator('.place-select[aria-current="true"]'),
      `${width}px no selected button`
    ).toHaveCount(0);
  }
});

test("WEB-PLACES-004: keeps a tall description popup inside the 320px map stage", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });
  const orderedSeedPlaces = [...seedPlaces].sort(
    (a, b) =>
      collator.compare(a.country, b.country) ||
      collator.compare(a.city, b.city) ||
      collator.compare(a.suburb, b.suburb) ||
      collator.compare(a.name, b.name) ||
      collator.compare(a.id, b.id)
  );
  const place = orderedSeedPlaces[0];
  expect(place, "seed data has a place").toBeDefined();
  if (!place) return;

  const longDescription =
    "A generous description used to verify that a taller popup still fits inside the narrow map stage. It wraps over several lines so the popup grows downward and must stay clear of the attribution and zoom controls while remaining readable near the marker.";
  type EmbeddedPlace = { id?: unknown; description?: unknown };
  await page.route("**/places*", async (route) => {
    const request = route.request();
    if (
      request.resourceType() === "document" &&
      new URL(request.url()).pathname === "/places"
    ) {
      const response = await route.fetch();
      let body = await response.text();
      const scriptMatch = body.match(
        /(<script\b[^>]*\bdata-places-data\b[^>]*>)([\s\S]*?)(<\/script>)/
      );
      if (!scriptMatch) {
        throw new Error("could not find embedded places data script in /places document");
      }
      const scriptIndex = scriptMatch.index;
      if (scriptIndex === undefined) {
        throw new Error("could not locate embedded places data script index");
      }
      const embedded = JSON.parse(scriptMatch[2]) as EmbeddedPlace[];
      const target = embedded.find((entry) => entry.id === place.id);
      if (!target) {
        throw new Error(`could not find ${place.id} in embedded places data`);
      }
      target.description = longDescription;
      const serialized = JSON.stringify(embedded)
        .replace(/</g, "\\u003c")
        .replace(/>/g, "\\u003e")
        .replace(/&/g, "\\u0026");
      body =
        body.slice(0, scriptIndex) +
        scriptMatch[1] +
        serialized +
        scriptMatch[3] +
        body.slice(scriptIndex + scriptMatch[0].length);
      await route.fulfill({ response, body });
      return;
    }
    await route.continue();
  });

  await gotoReady(page, `/places?place=${encodeURIComponent(place.id)}`);
  const popup = page.locator(".leaflet-popup");
  await expect(popup, "selected popup visible").toBeVisible();
  await expect(popup.locator(".place-description"), "long popup description").toHaveText(
    longDescription
  );
  await expectPopupContent(page, { ...place, description: longDescription });

  const boxes = await page.evaluate((placeId) => {
    const box = (selector: string): Box | null => {
      const element = document.querySelector<HTMLElement>(selector);
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      return {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height
      };
    };
    return {
      popup: box(".leaflet-popup"),
      close: box(".leaflet-popup .leaflet-popup-close-button"),
      marker: box(`[data-place-marker-id="${placeId}"]`),
      attribution: box(".leaflet-control-attribution"),
      zoom: box(".leaflet-control-zoom"),
      stage: box(".places-map-stage")
    };
  }, place.id);

  const popupBox = boxes.popup;
  const closeBox = boxes.close;
  const markerBox = boxes.marker;
  const attributionBox = boxes.attribution;
  const zoomBox = boxes.zoom;
  const stageBox = boxes.stage;
  expect(popupBox, "tall popup box").not.toBeNull();
  expect(closeBox, "tall popup close box").not.toBeNull();
  expect(markerBox, "tall popup marker box").not.toBeNull();
  expect(attributionBox, "attribution box").not.toBeNull();
  expect(zoomBox, "zoom box").not.toBeNull();
  expect(stageBox, "stage box").not.toBeNull();
  if (!popupBox || !closeBox || !markerBox || !attributionBox || !zoomBox || !stageBox) {
    return;
  }

  expect(insideBounds(popupBox, stageBox), "tall popup inside 320px map stage").toBe(true);
  expect(insideBounds(closeBox, stageBox), "tall popup close button inside stage").toBe(true);
  expect(insideBounds(markerBox, stageBox), "selected marker inside 320px map stage").toBe(true);
  expect(
    rectsOverlap(popupBox, attributionBox),
    "tall popup does not overlap attribution"
  ).toBe(false);
  expect(
    rectsOverlap(markerBox, attributionBox),
    "tall popup marker does not overlap attribution"
  ).toBe(false);
  expect(rectsOverlap(popupBox, zoomBox), "tall popup does not overlap zoom control").toBe(false);
  expect(rectsOverlap(markerBox, zoomBox), "tall popup marker does not overlap zoom control").toBe(false);

  await popup.locator(".leaflet-popup-close-button").click();
  await expect(popup, "tall popup closes").toBeHidden();
  await expect
    .poll(() => new URL(page.url()).searchParams.get("place"))
    .toBeNull();
  await expect(page.locator(".place-item.is-selected")).toHaveCount(0);
  await expect(page.locator('.place-select[aria-current="true"]')).toHaveCount(0);
});

test("WEB-PLACES-004: keeps list selection and popup in sync across filters", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoReady(page, "/places");

  const uniqueTagEntry = seedPlaces
    .flatMap((candidate) => candidate.tags.map((tag) => ({ tag, place: candidate })))
    .find(({ tag }) => filteredSeedPlaces({ tag }).length === 1);
  expect(uniqueTagEntry, "seed data has a uniquely tagged place").toBeDefined();
  if (!uniqueTagEntry) return;

  const { tag, place } = uniqueTagEntry;
  const item = page.locator(`.place-item[data-place-id="${place.id}"]`);
  const selectButton = item.locator(".place-select");
  const popup = page.locator(".leaflet-popup");

  await selectButton.click();
  await expect(item).toHaveClass(/\bis-selected\b/);
  await expect(selectButton).toHaveAttribute("aria-current", "true");
  await expect.poll(() => new URL(page.url()).searchParams.get("place")).toBe(place.id);
  await expect(popup).toBeVisible();
  await expect(popup.locator(".place-name")).toHaveText(place.name);

  await openFilters(page);
  const tagSelect = page.locator('[data-places-controls] select[name="tag"]');
  await tagSelect.selectOption(tag);
  await expect.poll(() => visibleItemIds(page)).toEqual([place.id]);
  await expect(item, "selection stays selected when tag filter keeps place").toHaveClass(
    /\bis-selected\b/
  );
  await expect(selectButton, "selected button stays current after tag filter").toHaveAttribute(
    "aria-current",
    "true"
  );
  expect(
    new URL(page.url()).searchParams.get("place"),
    "place param stays set when selection survives filter"
  ).toBe(place.id);
  await expect(popup, "popup stays open when selection survives filter").toBeVisible();
  await expect(popup.locator(".place-name")).toHaveText(place.name);

  const search = page.locator('[data-places-controls] input[name="q"]');
  await search.fill("zzzz-no-match-zzzz");
  await expect.poll(() => visibleItemIds(page)).toEqual([]);
  await expect(page.locator(".place-item.is-selected")).toHaveCount(0);
  await expect(page.locator('.place-select[aria-current="true"]')).toHaveCount(0);
  await expect
    .poll(() => new URL(page.url()).searchParams.get("place"))
    .toBeNull();
  await expect(popup, "popup closes when selection is filtered out").toBeHidden();

  await page.locator("[data-places-controls] [data-places-clear]").click();
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(seedPlaces));
  await expect(page.locator("[data-places-empty]")).toBeHidden();
  await expect(page.locator(".place-item.is-selected")).toHaveCount(0);
});

test("WEB-PLACES-004: selects a place from its address and description areas without hijacking links", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoReady(page, "/places");

  const first = page.locator(".place-item").first();
  const second = page.locator(".place-item").nth(1);
  const third = page.locator(".place-item").nth(2);
  const firstId = await first.getAttribute("data-place-id");
  const secondId = await second.getAttribute("data-place-id");
  expect(firstId, "first place id").toBeTruthy();
  expect(secondId, "second place id").toBeTruthy();
  if (!firstId || !secondId) return;

  const cursors = await page.evaluate(() => {
    const address = document.querySelector<HTMLElement>(".place-item .place-address");
    const description = document.querySelector<HTMLElement>(".place-item .place-description");
    return {
      address: address ? getComputedStyle(address).cursor : "",
      description: description ? getComputedStyle(description).cursor : ""
    };
  });
  expect(cursors.address, "address click area shows pointer cursor").toBe("pointer");
  expect(cursors.description, "description click area shows pointer cursor").toBe("pointer");

  const firstName = ((await first.locator(".place-select").textContent()) ?? "").trim();
  const secondName = ((await second.locator(".place-select").textContent()) ?? "").trim();
  await first.locator(".place-address").click();
  await expect(first, "address click selects the place").toHaveClass(/\bis-selected\b/);
  await expect(first.locator(".place-select")).toHaveAttribute("aria-current", "true");
  await expect(page.locator(".leaflet-popup:visible")).toHaveCount(1);
  await expect(page.locator(".leaflet-popup:visible .place-name")).toHaveText(firstName);
  expect(new URL(page.url()).searchParams.get("place")).toBe(firstId);
  expect(
    await first.locator(".place-select").evaluate((button) => document.activeElement === button),
    "address click focuses the place select button"
  ).toBe(true);

  await second.locator(".place-description").click();
  await expect(second, "description click selects another place").toHaveClass(/\bis-selected\b/);
  await expect(first, "previous place is deselected").not.toHaveClass(/\bis-selected\b/);
  await expect(second.locator(".place-select")).toHaveAttribute("aria-current", "true");
  await expect(page.locator(".leaflet-popup:visible")).toHaveCount(1);
  await expect(page.locator(".leaflet-popup:visible .place-name")).toHaveText(secondName);
  expect(new URL(page.url()).searchParams.get("place")).toBe(secondId);

  const mapsLink = third.locator(".place-maps-link");
  await mapsLink.evaluate((link) => {
    link.addEventListener("click", (event) => event.preventDefault(), { once: true });
  });
  await mapsLink.click();
  await expect(third, "Google Maps link does not select the card").not.toHaveClass(/\bis-selected\b/);
  await expect(second, "existing selection stays unchanged after Maps link click").toHaveClass(
    /\bis-selected\b/
  );
  expect(new URL(page.url()).searchParams.get("place")).toBe(secondId);

  await page.setViewportSize({ width: 390, height: 844 });
  await gotoReady(page, "/places");
  const sidebar = page.locator(".places-sidebar");
  const mobileCard = page.locator(".place-item").first();
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "half");
  await mobileCard.locator(".place-address").click();
  await expect(sidebar, "tapping address keeps the mobile sheet half open").toHaveAttribute(
    "data-sheet-snap",
    "half"
  );
  await expect(mobileCard).toHaveClass(/\bis-selected\b/);
  await expect(page.locator(".leaflet-popup:visible")).toHaveCount(1);
  expect(
    await page.locator("[data-places-sheet-body]").evaluate((element) => (element as HTMLElement).inert),
    "half sheet body remains interactive after address tap"
  ).toBe(false);
  expect(
    await page.evaluate(() => document.activeElement?.classList.contains("place-select")),
    "mobile address tap leaves focus on the select button"
  ).toBe(true);
});

test("WEB-PLACES-004: anchors the popup close button inside the scrollable content area", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 450 });
  await gotoReady(page, "/places");
  await page.locator(".place-select").first().click();

  const popup = page.locator(".leaflet-popup:visible");
  await expect(popup).toHaveCount(1);
  const metrics = await page.evaluate(() => {
    const box = (selector: string) => {
      const element = document.querySelector<HTMLElement>(selector);
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return {
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        right: rect.right,
        width: rect.width,
        height: rect.height
      };
    };
    const content = document.querySelector<HTMLElement>(".leaflet-popup-content");
    const card = document.querySelector<HTMLElement>(".leaflet-popup-content .place-card");
    return {
      wrapper: box(".leaflet-popup-content-wrapper"),
      content: box(".leaflet-popup-content"),
      close: box(".leaflet-popup-close-button"),
      card: box(".leaflet-popup-content .place-card"),
      contentOverflowY: content ? getComputedStyle(content).overflowY : "",
      cardPaddingRight: card ? Number.parseFloat(getComputedStyle(card).paddingRight) : 0,
      contentScrollHeight: content?.scrollHeight ?? 0,
      contentClientHeight: content?.clientHeight ?? 0
    };
  });

  expect(metrics.wrapper, "popup wrapper box").not.toBeNull();
  expect(metrics.content, "popup content box").not.toBeNull();
  expect(metrics.close, "popup close button box").not.toBeNull();
  expect(metrics.card, "popup card box").not.toBeNull();
  if (metrics.wrapper && metrics.content && metrics.close && metrics.card) {
    expect(metrics.contentOverflowY, "popup content is scrollable").toBe("auto");
    expect(
      metrics.contentScrollHeight,
      "short viewport popup overflows its content area"
    ).toBeGreaterThan(metrics.contentClientHeight);
    expect(
      metrics.wrapper.right - metrics.content.right,
      "scroll area runs to the inner right edge of the popup card"
    ).toBeLessThanOrEqual(8);
    expect(
      Math.abs(metrics.content.right - metrics.card.right),
      "card fills the scrollable content width"
    ).toBeLessThanOrEqual(2);
    expect(
      metrics.close.right,
      "close button sits inside the scrollable content right edge"
    ).toBeLessThanOrEqual(metrics.content.right + 1.5);
    expect(metrics.close.left).toBeGreaterThanOrEqual(metrics.content.left - 1.5);
    expect(
      metrics.close.top - metrics.content.top,
      "close button is anchored at the top of the content area"
    ).toBeLessThanOrEqual(6);
    expect(
      metrics.close.bottom,
      "close button spans the top of the content area"
    ).toBeLessThanOrEqual(metrics.content.top + 50);
    expect(
      metrics.cardPaddingRight,
      "card padding reserves space for the close button"
    ).toBeGreaterThanOrEqual(44);
    expect(metrics.wrapper.width, "popup keeps the journal card width").toBeGreaterThanOrEqual(330);
  }

  const scrolled = await page.evaluate(() => {
    const content = document.querySelector<HTMLElement>(".leaflet-popup-content");
    const close = document.querySelector<HTMLElement>(".leaflet-popup-close-button");
    if (!content || !close) return null;
    const before = close.getBoundingClientRect().top;
    content.scrollTop = 80;
    const after = close.getBoundingClientRect().top;
    return { before, after, scrollTop: content.scrollTop };
  });
  expect(scrolled, "scroll snapshot").not.toBeNull();
  if (scrolled) {
    expect(scrolled.scrollTop, "popup content scrolls").toBeGreaterThan(0);
    expect(
      Math.abs(scrolled.after - scrolled.before),
      "close button stays anchored while the popup content scrolls"
    ).toBeLessThanOrEqual(1);
  }

  await page.locator(".leaflet-popup:visible .leaflet-popup-close-button").click();
  await expect(page.locator(".leaflet-popup:visible")).toHaveCount(0);
});

test("WEB-PLACES-005: restores and updates URL query state with replaceState", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoReady(page, "/places");
  expect(new URL(page.url()).search).toBe("");
  const toggle = page.locator("[data-places-filters-toggle]");
  const panel = page.locator("[data-places-filters-panel]");
  await expect(toggle, "default URL starts with filters collapsed").toHaveAttribute(
    "aria-expanded",
    "false"
  );
  await expect(panel).toBeHidden();

  const taggedPlace = seedPlaces.find((place) => place.tags.length > 0);
  expect(taggedPlace, "seed data has a tagged place").toBeDefined();
  if (!taggedPlace) return;
  const taggedValue = taggedPlace.tags[0] ?? "";
  const fullArea = areaKey(taggedPlace);
  const fullAreaLabel = `${taggedPlace.country} / ${taggedPlace.city} / ${taggedPlace.suburb}`;
  const params = new URLSearchParams();
  params.set("q", taggedValue);
  params.set("category", taggedPlace.category);
  params.set("area", fullArea);
  params.set("tag", taggedValue);
  params.set("group", "category");
  params.set("place", taggedPlace.id);

  await gotoReady(page, `/places?${params.toString()}`);
  await expect(toggle, "valid non-default URL auto-opens filters").toHaveAttribute(
    "aria-expanded",
    "true"
  );
  await expect(panel).toBeVisible();
  const search = page.locator('[data-places-controls] input[name="q"]');
  const categorySelect = page.locator('[data-places-controls] select[name="category"]');
  const areaTriggerValue = page.locator("[data-places-area-trigger] [data-places-area-value]");
  const areaRadio = page.locator(
    `input[type="radio"][name="area"][data-places-area-option][value="${fullArea}"]`
  );
  const tagSelect = page.locator('[data-places-controls] select[name="tag"]');
  const groupSelect = page.locator('[data-places-controls] select[name="group"]');
  const count = page.locator("[data-places-count]");
  const item = page.locator(`.place-item[data-place-id="${taggedPlace.id}"]`);

  await expect(search).toHaveValue(taggedValue);
  await expect(categorySelect).toHaveValue(taggedPlace.category);
  await expect(areaTriggerValue, "area trigger restores full path").toHaveText(fullAreaLabel);
  await expect(areaRadio, "area radio restores checked option").toBeChecked();
  await expect(tagSelect).toHaveValue(taggedValue);
  await expect(groupSelect).toHaveValue("category");
  await expect(item).toHaveClass(/\bis-selected\b/);
  await expect(item.locator(".place-select")).toHaveAttribute("aria-current", "true");
  await expect(page.locator(".leaflet-popup .place-name")).toHaveText(taggedPlace.name);
  const expectedVisible = filteredSeedPlaces({
    query: taggedValue,
    category: taggedPlace.category,
    area: fullArea,
    tag: taggedValue
  });
  await expect(count).toHaveText(countText(expectedVisible.length, seedPlaces.length));
  const current = new URL(page.url());
  expect(current.searchParams.get("q")).toBe(taggedValue);
  expect(current.searchParams.get("category")).toBe(taggedPlace.category);
  expect(current.searchParams.get("area")).toBe(fullArea);
  expect(current.searchParams.get("tag")).toBe(taggedValue);
  expect(current.searchParams.get("group")).toBe("category");
  expect(current.searchParams.get("place")).toBe(taggedPlace.id);

  await gotoReady(
    page,
    "/places?q=%20%20&category=bogus&area=nowhere&tag=unknown&group=weird&place=missing"
  );
  await expect(toggle, "invalid URL leaves filters collapsed").toHaveAttribute(
    "aria-expanded",
    "false"
  );
  await expect(panel).toBeHidden();
  await expect(search).toHaveValue("");
  await expect(categorySelect).toHaveValue("");
  await expect(areaTriggerValue, "invalid area falls back to All areas").toHaveText(
    "All areas"
  );
  await expect(
    page.locator('input[type="radio"][name="area"][data-places-area-option][value=""]')
  ).toBeChecked();
  await expect(tagSelect).toHaveValue("");
  await expect(groupSelect).toHaveValue("area");
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(seedPlaces));
  expect(new URL(page.url()).search, "invalid params canonicalized away").toBe("");
  await expect(page.locator(".place-item.is-selected")).toHaveCount(0);

  const firstPlace = seedPlaces[0];
  const oppositeCategory = firstPlace.category === "eat" ? "visit" : "eat";
  await gotoReady(
    page,
    `/places?place=${encodeURIComponent(firstPlace.id)}&category=${oppositeCategory}`
  );
  await expect(page.locator(".place-item.is-selected")).toHaveCount(0);
  await expect(page.locator('.place-select[aria-current="true"]')).toHaveCount(0);
  const hiddenSelectedUrl = new URL(page.url());
  expect(hiddenSelectedUrl.searchParams.get("place")).toBeNull();
  expect(hiddenSelectedUrl.searchParams.get("category")).toBe(oppositeCategory);
  await expect.poll(() => visibleItemIds(page)).toEqual(
    placeIds(filteredSeedPlaces({ category: oppositeCategory }))
  );
  await page.locator("[data-places-controls] [data-places-clear]").click();
  await expect.poll(() => visibleItemIds(page)).toEqual(placeIds(seedPlaces));
  await expect.poll(() => new URL(page.url()).search).toBe("");

  await gotoReady(page, "/places");
  await expect(toggle, "history step starts with panel collapsed").toHaveAttribute(
    "aria-expanded",
    "false"
  );
  await openFilters(page);
  const historyLength = await page.evaluate(() => history.length);
  const topClear = page.locator("[data-places-controls] [data-places-clear]");

  await groupSelect.selectOption("category");
  await expect.poll(() => new URL(page.url()).search).toBe("?group=category");
  expect(await page.evaluate(() => history.length)).toBe(historyLength);

  await groupSelect.selectOption("area");
  await expect.poll(() => new URL(page.url()).search).toBe("");
  expect(await page.evaluate(() => history.length)).toBe(historyLength);

  const firstCategory = seedPlaces[0].category;
  await categorySelect.selectOption(firstCategory);
  await expect.poll(() => new URL(page.url()).search).toBe(`?category=${firstCategory}`);
  expect(await page.evaluate(() => history.length)).toBe(historyLength);

  await groupSelect.selectOption("category");
  await expect.poll(() => new URL(page.url()).search).toBe(
    `?category=${firstCategory}&group=category`
  );
  expect(await page.evaluate(() => history.length)).toBe(historyLength);

  const candidate = filteredSeedPlaces({ category: firstCategory })[0];
  expect(candidate, "at least one place in first category").toBeDefined();
  if (candidate) {
    await page.locator(`.place-item[data-place-id="${candidate.id}"] .place-select`).click();
    await expect.poll(() => new URL(page.url()).search).toBe(
      `?category=${firstCategory}&group=category&place=${candidate.id}`
    );
    expect(await page.evaluate(() => history.length)).toBe(historyLength);
  }

  await topClear.click();
  await expect.poll(() => new URL(page.url()).search).toBe("?group=category");
  expect(await page.evaluate(() => history.length)).toBe(historyLength);

  await groupSelect.selectOption("area");
  await expect.poll(() => new URL(page.url()).search).toBe("");
  expect(await page.evaluate(() => history.length)).toBe(historyLength);
});

test("WEB-PLACES-006: keeps the full-bleed layout usable from 320px to 1920px", async ({ page }) => {
  const viewports: [number, number][] = [
    [320, 568],
    [390, 450],
    [390, 844],
    [568, 320],
    [768, 1024],
    [844, 390],
    [1024, 768],
    [1440, 900],
    [1920, 1080]
  ];

  for (const [width, height] of viewports) {
    await page.setViewportSize({ width, height });
    await gotoReady(page, "/places");

    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    );
    expect(noOverflow, `${width}px no horizontal overflow`).toBe(true);
    await expect(page.locator("[data-profile-card]"), `${width}px no profile card`).toHaveCount(0);
    await expect(page.locator(".leaflet-control-zoom"), `${width}px zoom control`).toBeVisible();
    for (const level of ["h2", "h3", "h4"] as const) {
      await expect(
        page.locator(`[data-places-list] ${level}.places-group-title`),
        `${width}px ${level} hierarchy headings`
      ).not.toHaveCount(0);
    }
    await expect(
      page.locator("[data-places-list] .places-group-glyph"),
      `${width}px country and city glyphs`
    ).not.toHaveCount(0);
    await expect(
      page.locator("[data-places-list] h4 .places-group-glyph"),
      `${width}px suburb headings have no glyph`
    ).toHaveCount(0);
    await expectNoAreaIndentation(page, `${width}px layout`);
    await expect(
      page.locator(
        ".place-item .place-meta, .place-item .place-category, .place-item .place-area"
      ),
      `${width}px list cards omit category and area meta`
    ).toHaveCount(0);

    const metrics = await page.evaluate(() => {
      const box = (selector: string) => {
        const element = document.querySelector<HTMLElement>(selector);
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        return {
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height
        };
      };
      const headerElement = document.querySelector<HTMLElement>("header.menubar");
      const sidebarElement = document.querySelector<HTMLElement>(".places-sidebar");
      const sidebarStyle = sidebarElement ? getComputedStyle(sidebarElement) : null;
      const bodyElement = document.querySelector<HTMLElement>("[data-places-sheet-body]");
      const bodyStyle = bodyElement ? getComputedStyle(bodyElement) : null;
      const handleElement = document.querySelector<HTMLElement>("[data-places-sheet-handle]");
      const footerElement = document.querySelector<HTMLElement>(".site-footer");
      return {
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        header: box("header.menubar"),
        headerPosition: headerElement ? getComputedStyle(headerElement).position : "",
        stage: box(".places-map-stage"),
        sidebar: box(".places-sidebar"),
        zoom: box(".leaflet-control-zoom"),
        footer: box(".site-footer"),
        footerDisplay: footerElement ? getComputedStyle(footerElement).display : "",
        sheetActive: document.documentElement.dataset.placesSheet === "active",
        sheetSnap: sidebarElement?.dataset.sheetSnap ?? "",
        sidebarPosition: sidebarStyle?.position ?? "",
        sidebarOverflowY: sidebarStyle?.overflowY ?? "",
        sidebarBoxShadow: sidebarStyle?.boxShadow ?? "",
        sidebarBorderRightWidth: sidebarStyle
          ? Number.parseFloat(sidebarStyle.borderRightWidth)
          : 0,
        sidebarBorderRadius: sidebarStyle?.borderRadius ?? "",
        sidebarBackgroundImage: sidebarStyle?.backgroundImage ?? "",
        sidebarPaddingLeft: sidebarStyle ? Number.parseFloat(sidebarStyle.paddingLeft) : 0,
        sidebarPaddingRight: sidebarStyle ? Number.parseFloat(sidebarStyle.paddingRight) : 0,
        sidebarScrollHeight: sidebarElement?.scrollHeight ?? 0,
        sidebarClientHeight: sidebarElement?.clientHeight ?? 0,
        bodyHeight: bodyElement?.getBoundingClientRect().height ?? 0,
        bodyPaddingLeft: bodyStyle ? Number.parseFloat(bodyStyle.paddingLeft) : 0,
        bodyPaddingRight: bodyStyle ? Number.parseFloat(bodyStyle.paddingRight) : 0,
        bodyOverflowY: bodyStyle?.overflowY ?? "",
        bodyScrollHeight: bodyElement?.scrollHeight ?? 0,
        bodyClientHeight: bodyElement?.clientHeight ?? 0,
        handleHeight: box("[data-places-sheet-handle]")?.height ?? 0,
        handleDisplay: handleElement ? getComputedStyle(handleElement).display : "",
        htmlOverflow: getComputedStyle(document.documentElement).overflow,
        documentScrollHeight: document.documentElement.scrollHeight
      };
    });

    const stage = metrics.stage;
    const sidebar = metrics.sidebar;
    const header = metrics.header;
    const zoom = metrics.zoom;
    const footer = metrics.footer;
    expect(stage, `${width}px map stage box`).not.toBeNull();
    expect(sidebar, `${width}px sidebar box`).not.toBeNull();
    expect(header, `${width}px header box`).not.toBeNull();
    expect(zoom, `${width}px zoom box`).not.toBeNull();
    expect(footer, `${width}px footer box`).not.toBeNull();
    if (!stage || !sidebar || !header || !zoom || !footer) continue;

    expect(Math.abs(stage.width - width), `${width}px map stage width`).toBeLessThanOrEqual(1);

    if (width >= 1024) {
      expect(metrics.headerPosition, `${width}px menubar is sticky`).toBe("sticky");
      expect(Math.abs(header.top), `${width}px sticky menubar at top`).toBeLessThanOrEqual(1);
      expect(metrics.sheetActive, `${width}px sheet inactive on desktop`).toBe(false);
      expect(metrics.footerDisplay, `${width}px desktop footer visible`).not.toBe("none");
      expect(metrics.handleDisplay, `${width}px handle hidden on desktop`).toBe("none");
      expect(Math.abs(stage.top - header.bottom), `${width}px stage starts below menubar`).toBeLessThanOrEqual(2);
      expect(
        Math.abs(stage.height - (height - header.height)),
        `${width}px stage height fills viewport below menubar`
      ).toBeLessThanOrEqual(3);
      expect(metrics.sidebarPosition, `${width}px sidebar absolute`).toBe("absolute");
      expect(
        Math.abs(sidebar.left - stage.left),
        `${width}px sidebar flush with stage left`
      ).toBeLessThanOrEqual(1);
      expect(
        Math.abs(sidebar.top - stage.top),
        `${width}px sidebar flush with stage top`
      ).toBeLessThanOrEqual(1);
      expect(
        Math.abs(sidebar.bottom - stage.bottom),
        `${width}px sidebar flush with stage bottom`
      ).toBeLessThanOrEqual(1);
      expect(
        Math.abs(sidebar.height - stage.height),
        `${width}px sidebar is full stage height`
      ).toBeLessThanOrEqual(2);
      expect(metrics.sidebarBoxShadow, `${width}px sidebar has no floating shadow`).toBe("none");
      expect(
        metrics.sidebarBorderRightWidth,
        `${width}px sidebar has right divider`
      ).toBeGreaterThanOrEqual(1);
      expect(sidebar.width, `${width}px sidebar width`).toBeGreaterThanOrEqual(280);
      expect(sidebar.width, `${width}px sidebar width`).toBeLessThanOrEqual(340);
      expect(metrics.sidebarOverflowY, `${width}px sidebar overflow-y`).toBe("auto");
      expect(
        metrics.sidebarScrollHeight,
        `${width}px sidebar scrolls internally`
      ).toBeGreaterThan(metrics.sidebarClientHeight);
      expect(footer.top, `${width}px footer follows map stage`).toBeGreaterThanOrEqual(stage.bottom - 1);
      expect(zoom.left, `${width}px zoom control clear of sidebar`).toBeGreaterThan(sidebar.right - 1);
    } else {
      expect(metrics.headerPosition, `${width}px narrow menubar is sticky`).toBe("sticky");
      expect(Math.abs(header.top), `${width}px sticky menubar sits at top`).toBeLessThanOrEqual(1);
      expect(metrics.sheetActive, `${width}px mobile sheet is active`).toBe(true);
      expect(metrics.sheetSnap, `${width}px sheet starts half open`).toBe("half");
      expect(metrics.footerDisplay, `${width}px footer is hidden`).toBe("none");
      expect(metrics.handleDisplay, `${width}px handle is shown`).toBe("flex");
      expect(metrics.handleHeight, `${width}px handle touch height`).toBeGreaterThanOrEqual(44);
      expect(Math.abs(stage.top - header.bottom), `${width}px stage starts below menubar`).toBeLessThanOrEqual(2);
      expect(
        Math.abs(stage.height - (height - header.height)),
        `${width}px stage fills the space below the menubar`
      ).toBeLessThanOrEqual(3);
      expect(metrics.sidebarPosition, `${width}px sidebar becomes a fixed sheet`).toBe("fixed");
      const available = height - header.height;
      const fullHeight = Math.max(56, available - 12 - 8);
      const halfVisible = Math.min(
        fullHeight,
        Math.max(56 + 192, available * 0.55),
        Math.max(56, available - 8 - 200)
      );
      const expectedTop = height - 8 - halfVisible;
      expect(sidebar.left, `${width}px sheet left gap`).toBeCloseTo(8, 0);
      expect(sidebar.right, `${width}px sheet right gap`).toBeCloseTo(width - 8, 0);
      expect(sidebar.width, `${width}px sheet width`).toBeCloseTo(width - 16, 0);
      expect(sidebar.top, `${width}px half sheet top`).toBeCloseTo(expectedTop, 0);
      expect(
        Math.abs(sidebar.bottom - (height - 8)),
        `${width}px card bottom stays inside the viewport with a bottom gap`
      ).toBeLessThanOrEqual(2);
      expect(
        Math.abs(sidebar.height - halfVisible),
        `${width}px visible card height equals the half snap height`
      ).toBeLessThanOrEqual(2);
      if (halfVisible > 56.5) {
        expect(
          sidebar.top - header.bottom,
          `${width}px half sheet leaves at least 200px of map above it`
        ).toBeGreaterThanOrEqual(199);
      }
      expect(metrics.sidebarOverflowY, `${width}px sheet clips its paper card`).toBe("hidden");
      expect(metrics.sidebarBoxShadow, `${width}px sheet has an upward paper shadow`).not.toBe("none");
      expect(metrics.sidebarBorderRadius, `${width}px sheet has rounded paper corners`).not.toBe("0px");
      expect(metrics.sidebarBackgroundImage, `${width}px sheet keeps paper grain`).toContain(
        "paper-grain-light.webp"
      );
      expect(metrics.sidebarPaddingLeft, `${width}px sheet side padding moves to body`).toBe(0);
      expect(metrics.sidebarPaddingRight, `${width}px sheet side padding moves to body`).toBe(0);
      expect(metrics.bodyPaddingLeft, `${width}px sheet body left padding`).toBeCloseTo(12, 1);
      expect(metrics.bodyPaddingRight, `${width}px sheet body right padding`).toBeCloseTo(12, 1);
      expect(metrics.bodyOverflowY, `${width}px sheet body scrolls`).toBe("auto");
      expect(
        metrics.bodyScrollHeight,
        `${width}px sheet body has scrollable place list`
      ).toBeGreaterThan(metrics.bodyClientHeight);
      expect(
        Math.abs(metrics.bodyHeight - (halfVisible - 56)),
        `${width}px sheet body viewport matches visible sheet`
      ).toBeLessThanOrEqual(1);
      expect(metrics.htmlOverflow, `${width}px page scroll locked`).toBe("hidden");
      expect(
        metrics.documentScrollHeight,
        `${width}px page cannot grow beyond viewport`
      ).toBeLessThanOrEqual(height + 1);
      expect(zoom.left, `${width}px zoom inside stage left`).toBeGreaterThanOrEqual(stage.left - 1);
      expect(zoom.right, `${width}px zoom inside stage right`).toBeLessThanOrEqual(stage.right + 1);
      expect(zoom.top, `${width}px zoom inside stage top`).toBeGreaterThanOrEqual(stage.top - 1);
      expect(zoom.bottom, `${width}px zoom inside stage bottom`).toBeLessThanOrEqual(stage.bottom + 1);
    }

    if (width === 320 || width === 390) {
      const fontSizePx = await page.evaluate(() => {
        const input = document.querySelector<HTMLElement>('[data-places-controls] input[name="q"]');
        const selects = Array.from(
          document.querySelectorAll<HTMLElement>("[data-places-controls] select")
        );
        return [input, ...selects].map((element) =>
          element ? Number.parseFloat(getComputedStyle(element).fontSize) : 0
        );
      });
      expect(fontSizePx.length, `${width}px search and select control count`).toBeGreaterThanOrEqual(4);
      for (const size of fontSizePx) {
        expect(size, `${width}px search/select font size avoids iOS zoom`).toBeGreaterThanOrEqual(16);
      }
    }

    if (width === 320 || width === 390) {
      const flow = await page.evaluate(() => {
        const stageElement = document.querySelector<HTMLElement>(".places-map-stage");
        const sidebarElement = document.querySelector<HTMLElement>(".places-sidebar");
        const headerElement = document.querySelector<HTMLElement>("header.menubar");
        if (!stageElement || !sidebarElement || !headerElement) return null;
        const stageRect = stageElement.getBoundingClientRect();
        const sidebarRect = sidebarElement.getBoundingClientRect();
        const headerRect = headerElement.getBoundingClientRect();
        return {
          stagePrecedesSidebar: Boolean(
            stageElement.compareDocumentPosition(sidebarElement) &
              Node.DOCUMENT_POSITION_FOLLOWING
          ),
          sidebarFixed: getComputedStyle(sidebarElement).position === "fixed",
          sidebarTop: sidebarRect.top,
          headerBottom: headerRect.bottom,
          stageBottom: stageRect.bottom
        };
      });
      expect(flow, `${width}px flow order snapshot`).not.toBeNull();
      expect(flow?.stagePrecedesSidebar, `${width}px map stage precedes sidebar in DOM`).toBe(true);
      expect(flow?.sidebarFixed, `${width}px sidebar overlays the map`).toBe(true);
      expect(flow?.sidebarTop ?? -1, `${width}px sheet sits below the menubar`).toBeGreaterThanOrEqual(
        (flow?.headerBottom ?? Infinity) - 1
      );
      expect(flow?.sidebarTop ?? Infinity, `${width}px sheet starts within the map stage`).toBeLessThanOrEqual(
        flow?.stageBottom ?? -1
      );

      await page.locator(".menubar-tab").last().focus();
      await page.keyboard.press("Tab");
      const focusOrder = await page.evaluate(() => {
        const active = document.activeElement;
        const stageElement = document.querySelector<HTMLElement>(".places-map-stage");
        const sidebarElement = document.querySelector<HTMLElement>(".places-sidebar");
        if (!active || !stageElement || !sidebarElement) return null;
        return {
          inStage: stageElement.contains(active),
          inSidebar: sidebarElement.contains(active),
          activeTag: active.tagName,
          activeClass: (active as HTMLElement).className
        };
      });
      expect(focusOrder, `${width}px tab focus order`).not.toBeNull();
      expect(
        focusOrder?.inStage,
        `${width}px first tab stop after menubar lands in map stage (${focusOrder?.activeTag}.${focusOrder?.activeClass})`
      ).toBe(true);
      expect(focusOrder?.inSidebar, `${width}px first tab stop before sidebar controls`).toBe(false);
    }
  }
});

test("WEB-PLACES-007: labels controls, exposes live counts, selected state and keyboard-operable markers", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoReady(page, "/places");

  const search = page.getByLabel("Search places", { exact: true });
  const toggle = page.locator("[data-places-filters-toggle]");
  const panel = page.locator("[data-places-filters-panel]");
  const areaTrigger = page.locator("[data-places-area-trigger]");
  const popover = page.locator("[data-places-area-popover]");

  await expect(search).toBeVisible();
  await expect(page.locator("[data-places-count]")).toHaveAttribute("aria-live", "polite");
  for (const level of ["h2", "h3", "h4"] as const) {
    expect(
      await page.locator(`[data-places-list] ${level}.places-group-title`).count(),
      `real ${level} hierarchy headings`
    ).toBeGreaterThan(0);
  }
  await expect(page.locator("[data-places-list] .places-group-glyph")).not.toHaveCount(0);
  await expect(page.locator("[data-places-list] h4 .places-group-glyph")).toHaveCount(0);
  await expect(page.getByLabel("Category", { exact: true })).toBeHidden();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toBeHidden();

  await page.keyboard.press("Tab");
  await toggle.focus();
  await expectFocusVisible(toggle, "filters toggle");
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(panel).toBeVisible();
  await expect(page.getByLabel("Category", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Tag", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Group by", { exact: true })).toBeVisible();

  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toBeHidden();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(panel).toBeVisible();

  await expect(page.locator("#places-area-label")).toHaveText("Area");
  await expect(areaTrigger).toBeVisible();
  const areaAccessibleName = await areaTrigger.evaluate((element) => {
    const labelledBy = element.getAttribute("aria-labelledby");
    const referenceText = labelledBy
      ? labelledBy
          .split(/\s+/)
          .map((id) => document.getElementById(id)?.textContent ?? "")
          .join(" ")
      : "";
    return [
      element.getAttribute("aria-label") ?? "",
      referenceText,
      element.textContent ?? ""
    ].join(" ");
  });
  expect(areaAccessibleName, "area trigger accessible name includes Area").toContain("Area");
  expect(areaAccessibleName, "area trigger accessible value").toContain("All areas");
  const areaTriggerBox = await areaTrigger.boundingBox();
  expect(areaTriggerBox?.height ?? 0, "area trigger touch height").toBeGreaterThanOrEqual(44);

  await page.keyboard.press("Tab");
  await areaTrigger.focus();
  await expectFocusVisible(areaTrigger, "area trigger");
  await page.keyboard.press("Enter");
  await expect(areaTrigger).toHaveAttribute("aria-expanded", "true");
  await expect(popover).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(areaTrigger).toHaveAttribute("aria-expanded", "false");
  await expect(popover).toBeHidden();
  await expect(areaTrigger, "Escape returns focus to area trigger").toBeFocused();

  await page.keyboard.press("Enter");
  await expect(popover).toBeVisible();
  const expandButton = popover.locator("button[data-area-expand]").first();
  await expect(expandButton).toBeVisible();
  const initialExpandState = await expandButton.getAttribute("aria-expanded");
  await page.keyboard.press("Tab");
  await expandButton.focus();
  await expectFocusVisible(expandButton, "area expand button");
  await page.keyboard.press("Space");
  await expect(expandButton).toHaveAttribute(
    "aria-expanded",
    initialExpandState === "true" ? "false" : "true"
  );
  const allAreasRadio = popover.locator(
    'input[type="radio"][name="area"][data-places-area-option][value=""]'
  );
  await expect(allAreasRadio).toBeVisible();
  await page.keyboard.press("Tab");
  await allAreasRadio.focus();
  await expectFocusVisible(allAreasRadio, "area radio");
  await page.keyboard.press("Escape");
  await expect(popover).toBeHidden();
  await expect(areaTrigger).toBeFocused();

  const externalLinksOk = await page
    .locator(".place-item .place-maps-link")
    .evaluateAll((elements) =>
      elements.length > 0 &&
      elements.every(
        (element) =>
          element.getAttribute("target") === "_blank" &&
          (element.getAttribute("rel") ?? "").includes("noreferrer")
      )
    );
  expect(externalLinksOk, "list external links open in new tab safely").toBe(true);

  await search.focus();
  const searchFocus = await search.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      focusVisible: element.matches(":focus-visible"),
      outlineStyle: style.outlineStyle,
      outlineWidth: Number.parseFloat(style.outlineWidth)
    };
  });
  expect(searchFocus.focusVisible, "search focus-visible").toBe(true);
  expect(searchFocus.outlineStyle, "search outline style").not.toBe("none");
  expect(searchFocus.outlineWidth, "search outline width").toBeGreaterThan(0);

  const map = page.locator(".places-map");
  await page.keyboard.press("Tab");
  await map.focus();
  const mapFocus = await map.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      focusVisible: element.matches(":focus-visible"),
      outlineStyle: style.outlineStyle,
      outlineWidth: Number.parseFloat(style.outlineWidth),
      active: document.activeElement === element
    };
  });
  expect(mapFocus.active, "map receives focus").toBe(true);
  expect(mapFocus.focusVisible, "map focus-visible").toBe(true);
  expect(mapFocus.outlineStyle, "map outline style").not.toBe("none");
  expect(mapFocus.outlineWidth, "map outline width").toBeGreaterThan(0);

  const place = seedPlaces[0];
  const item = page.locator(`.place-item[data-place-id="${place.id}"]`);
  const selectButton = item.locator(".place-select");
  await selectButton.click();
  await expect(selectButton).toHaveAttribute("aria-current", "true");
  await expect(page.locator(".leaflet-popup")).toBeVisible();
  const popupLink = page.locator(".leaflet-popup .place-maps-link");
  await expect(popupLink).toHaveAttribute("target", "_blank");
  expect((await popupLink.getAttribute("rel")) ?? "", "popup link rel").toContain("noreferrer");

  await page.keyboard.press("Tab");
  await selectButton.focus();
  const buttonFocus = await selectButton.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      focusVisible: element.matches(":focus-visible"),
      outlineStyle: style.outlineStyle,
      outlineWidth: Number.parseFloat(style.outlineWidth)
    };
  });
  expect(buttonFocus.focusVisible, "place button focus-visible").toBe(true);
  expect(buttonFocus.outlineStyle, "place button outline style").not.toBe("none");
  expect(buttonFocus.outlineWidth, "place button outline width").toBeGreaterThan(0);

  await page.locator(".leaflet-popup .leaflet-popup-close-button").click();
  await expect(selectButton).not.toHaveAttribute("aria-current", "true");

  const marker = page.locator(`[data-place-marker-id="${place.id}"]`);
  await expect(marker).toBeVisible();
  await marker.focus();
  await expect(marker).toHaveAttribute("role", "button");
  await expect(marker).toHaveAttribute("tabindex", "0");
  const markerName = await marker.evaluate((element) =>
    [element.getAttribute("aria-label"), element.getAttribute("title"), element.textContent ?? ""]
      .filter(Boolean)
      .join(" ")
  );
  expect(markerName, "marker accessible name includes place name").toContain(place.name);

  await marker.press("Enter");
  await expect(item).toHaveClass(/\bis-selected\b/);
  await expect(selectButton).toHaveAttribute("aria-current", "true");
  await expect.poll(() => new URL(page.url()).searchParams.get("place")).toBe(place.id);
  await expect(page.locator(".leaflet-popup .place-name")).toHaveText(place.name);
  await expect(marker, "selected marker announces aria-pressed").toHaveAttribute(
    "aria-pressed",
    "true"
  );

  await page.locator(".leaflet-popup .leaflet-popup-close-button").click();
  await expect(page.locator(".leaflet-popup")).toBeHidden();
  await expect(item).not.toHaveClass(/\bis-selected\b/);
  await expect(selectButton).not.toHaveAttribute("aria-current", "true");

  await marker.focus();
  await page.keyboard.press(" ");
  await expect(item, "Space on marker selects list item").toHaveClass(/\bis-selected\b/);
  await expect(selectButton).toHaveAttribute("aria-current", "true");
  await expect(page.locator(".leaflet-popup .place-name")).toHaveText(place.name);
  await expect(marker).toHaveAttribute("aria-pressed", "true");
});

test("WEB-PLACES-007: respects reduced motion and keeps light and dark themes legible", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await gotoReady(page, "/places");

  const reduceMatches = await page.evaluate(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  expect(reduceMatches, "reduced-motion media query active").toBe(true);
  const durations = await page.evaluate(() => {
    const selectors = [
      ".places-controls",
      'input[name="q"]',
      ".place-item",
      "[data-places-controls] [data-places-clear]"
    ];
    return selectors.map((selector) => {
      const element = document.querySelector<HTMLElement>(selector);
      if (!element) {
        return { selector, transitionDuration: "", animationDuration: "" };
      }
      const style = getComputedStyle(element);
      return {
        selector,
        transitionDuration: style.transitionDuration,
        animationDuration: style.animationDuration
      };
    });
  });
  for (const entry of durations) {
    expect(entry.transitionDuration, `${entry.selector} transition disabled`).toBe("0s");
    expect(entry.animationDuration, `${entry.selector} animation disabled`).toBe("0s");
  }

  const reducedPlace = seedPlaces[0];
  await page.locator(`.place-item[data-place-id="${reducedPlace.id}"] .place-select`).click();
  await expect(page.locator(`[data-place-marker-id="${reducedPlace.id}"]`)).toBeVisible();
  await expect(page.locator(".leaflet-popup .place-name")).toHaveText(reducedPlace.name);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await gotoReady(page, "/places");

  const lightColors = await page.evaluate(() => {
    const colorOf = (selector: string) => {
      const element = document.querySelector<HTMLElement>(selector);
      return element ? getComputedStyle(element).color : null;
    };
    const backgroundOf = (selector: string) => {
      const element = document.querySelector<HTMLElement>(selector);
      return element ? getComputedStyle(element).backgroundColor : null;
    };
    return {
      sidebarBackground: backgroundOf(".places-sidebar"),
      cardBackground: backgroundOf(".place-item .place-card"),
      titleColor: colorOf(".places-title"),
      addressColor: colorOf(".place-item .place-address")
    };
  });
  expect(lightColors.sidebarBackground).toBe("rgb(244, 238, 226)");
  expect(lightColors.cardBackground).toBe("rgb(251, 246, 236)");
  expect(lightColors.titleColor).toBe("rgb(42, 33, 24)");
  expect(lightColors.addressColor).toBe("rgb(96, 80, 62)");
  expect(
    contrastRatio(lightColors.titleColor ?? "", lightColors.sidebarBackground ?? ""),
    "light title contrast"
  ).toBeGreaterThanOrEqual(4.5);
  expect(
    contrastRatio(lightColors.addressColor ?? "", lightColors.cardBackground ?? ""),
    "light address contrast on paper card"
  ).toBeGreaterThanOrEqual(4.5);

  await page.locator(".place-item .place-select").first().click();
  await expect(page.locator(".leaflet-popup")).toBeVisible();
  const lightPopup = await page.evaluate(() => {
    const content = document.querySelector<HTMLElement>(".leaflet-popup-content");
    const wrapper = document.querySelector<HTMLElement>(".leaflet-popup-content-wrapper");
    return content && wrapper
      ? {
          contentColor: getComputedStyle(content).color,
          wrapperBackground: getComputedStyle(wrapper).backgroundColor
        }
      : null;
  });
  expect(lightPopup, "light popup colors").not.toBeNull();
  if (lightPopup) {
    expect(
      contrastRatio(lightPopup.contentColor, lightPopup.wrapperBackground),
      "light popup contrast"
    ).toBeGreaterThanOrEqual(4.5);
  }

  const themeButton = page.locator("footer [data-theme-cycle]");
  await themeButton.click();
  await themeButton.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  if (!(await page.locator(".leaflet-popup").isVisible())) {
    await page.locator(".place-item .place-select").first().click();
  }
  await expect(page.locator(".leaflet-popup")).toBeVisible();

  const darkColors = await page.evaluate(() => {
    const colorOf = (selector: string) => {
      const element = document.querySelector<HTMLElement>(selector);
      return element ? getComputedStyle(element).color : null;
    };
    const backgroundOf = (selector: string) => {
      const element = document.querySelector<HTMLElement>(selector);
      return element ? getComputedStyle(element).backgroundColor : null;
    };
    const content = document.querySelector<HTMLElement>(".leaflet-popup-content");
    const wrapper = document.querySelector<HTMLElement>(".leaflet-popup-content-wrapper");
    return {
      sidebarBackground: backgroundOf(".places-sidebar"),
      cardBackground: backgroundOf(".place-item .place-card"),
      titleColor: colorOf(".places-title"),
      addressColor: colorOf(".place-item .place-address"),
      popupContent: content && wrapper
        ? {
            contentColor: getComputedStyle(content).color,
            wrapperBackground: getComputedStyle(wrapper).backgroundColor
          }
        : null
    };
  });
  expect(darkColors.sidebarBackground, "dark sidebar background").toBe("rgb(30, 26, 21)");
  expect(darkColors.cardBackground, "dark paper card background").toBe("rgb(42, 36, 29)");
  expect(darkColors.titleColor, "dark sidebar title text").toBe("rgb(241, 233, 219)");
  expect(darkColors.addressColor, "dark sidebar address text").toBe("rgb(196, 183, 163)");
  expect(
    contrastRatio(darkColors.titleColor ?? "", darkColors.sidebarBackground ?? ""),
    "dark title contrast"
  ).toBeGreaterThanOrEqual(4.5);
  expect(
    contrastRatio(darkColors.addressColor ?? "", darkColors.cardBackground ?? ""),
    "dark address contrast on paper card"
  ).toBeGreaterThanOrEqual(4.5);
  expect(darkColors.popupContent, "dark popup colors").not.toBeNull();
  if (darkColors.popupContent) {
    expect(
      contrastRatio(
        darkColors.popupContent.contentColor,
        darkColors.popupContent.wrapperBackground
      ),
      "dark popup contrast"
    ).toBeGreaterThanOrEqual(4.5);
    if (lightPopup) {
      expect(
        darkColors.popupContent.wrapperBackground,
        "popup surface adapts to dark theme"
      ).not.toBe(lightPopup.wrapperBackground);
    }
  }
});

test("WEB-PLACES-007: styles sidebar, cards, popup and controls as a self-hosted handwritten paper journal", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoReady(page, "/places");

  await expect
    .poll(() => page.evaluate(() => document.fonts.check('16px "Nothing You Could Do"')))
    .toBe(true);

  const readStyles = (selectors: string[]) =>
    page.evaluate((list) => {
      const read = (selector: string) => {
        const element = document.querySelector<HTMLElement>(selector);
        if (!element) return null;
        const style = getComputedStyle(element);
        return {
          fontFamily: style.fontFamily,
          fontSize: style.fontSize,
          backgroundColor: style.backgroundColor,
          backgroundImage: style.backgroundImage,
          boxShadow: style.boxShadow,
          borderRadius: style.borderRadius,
          borderRightWidth: style.borderRightWidth
        };
      };
      return Object.fromEntries(list.map((selector) => [selector, read(selector)]));
    }, selectors);

  const initial = await readStyles([
    ".places-sidebar",
    ".places-title",
    ".places-items .place-card",
    ".places-items .place-item:first-child .place-card",
    ".places-items .place-card .place-name",
    ".places-items .place-card > .place-address",
    ".places-items .place-description",
    ".places-items .place-maps-link",
    ".places-group-title"
  ]);

  for (const selector of [
    ".places-sidebar",
    ".places-items .place-card",
    ".places-title"
  ]) {
    expect(initial[selector], `${selector} exists`).not.toBeNull();
  }
  const sidebar = initial[".places-sidebar"];
  const card = initial[".places-items .place-card"];
  const title = initial[".places-title"];
  if (!sidebar || !card || !title) return;

  expect(sidebar.backgroundColor, "paper sidebar base colour").toBe("rgb(244, 238, 226)");
  expect(sidebar.backgroundImage, "sidebar uses generated paper grain").toContain(
    "/paper-grain-light.webp"
  );
  expect(sidebar.boxShadow, "sidebar stays flush without outer shadow").toBe("none");
  expect(sidebar.borderRightWidth, "sidebar keeps the bound seam divider").toBe("1px");

  expect(card.backgroundImage, "info cards use generated paper grain").toContain(
    "/paper-grain-light.webp"
  );
  expect(card.boxShadow, "info cards have a paper contact shadow").not.toBe("none");
  expect(card.borderRadius, "info cards have hand-cut corners").not.toBe("0px");
  expect(
    initial[".places-items .place-card .place-name"]?.fontFamily,
    "card heading uses handwritten face"
  ).toContain("Nothing You Could Do");
  expect(title.fontFamily, "title uses handwritten face").toContain("Nothing You Could Do");

  for (const selector of [
    ".places-items .place-description",
    ".places-items .place-card > .place-address",
    ".places-group-title"
  ]) {
    const style = initial[selector];
    expect(style, `${selector} exists`).not.toBeNull();
    expect(style?.fontFamily, `${selector} keeps body face`).toContain("Miranda Sans");
    expect(style?.fontFamily, `${selector} does not use handwriting`).not.toContain(
      "Nothing You Could Do"
    );
  }
  const cardAddress = initial[".places-items .place-card > .place-address"];
  const cardDescription = initial[".places-items .place-description"];
  expect(cardAddress?.fontSize, "card address has small-print font size").toBe("11.84px");
  expect(
    Number.parseFloat(cardAddress?.fontSize ?? "0"),
    "card address is smaller than the description"
  ).toBeLessThan(Number.parseFloat(cardDescription?.fontSize ?? "0"));
  expect(
    initial[".places-items .place-maps-link"]?.fontFamily,
    "map links use handwritten face"
  ).toContain("Nothing You Could Do");

  const tape = await page
    .locator(".places-items .place-card")
    .first()
    .evaluate((element) => {
      const style = getComputedStyle(element, "::before");
      return { content: style.content, backgroundImage: style.backgroundImage };
    });
  expect(tape.content, "first journal card has a tape accent").toBe('""');
  expect(tape.backgroundImage, "tape accent renders stripes over warm tape").toContain(
    "repeating-linear-gradient"
  );

  await page.locator("[data-places-filters-toggle]").click();
  const toggle = await readStyles([
    ".places-filters-toggle",
    ".places-controls input[type=\"search\"]",
    ".places-controls select"
  ]);
  for (const selector of [
    ".places-filters-toggle",
    ".places-controls input[type=\"search\"]",
    ".places-controls select"
  ]) {
    const style = toggle[selector];
    expect(style, `${selector} exists`).not.toBeNull();
    expect(style?.backgroundImage, `${selector} uses paper grain`).toContain(
      "/paper-grain-light.webp"
    );
  }
  expect(
    toggle[".places-controls input[type=\"search\"]"]?.boxShadow,
    "search field looks pressed into paper"
  ).toContain("inset");

  await page.locator("[data-places-area-trigger]").click();
  const area = await readStyles([
    ".places-area-trigger",
    ".places-area-popover",
    ".places-area-trigger-chevron"
  ]);
  await expect(page.locator("[data-places-area-popover]")).toBeVisible();
  expect(area[".places-area-trigger"]?.backgroundImage, "area trigger uses paper grain").toContain(
    "/paper-grain-light.webp"
  );
  expect(area[".places-area-popover"]?.backgroundImage, "area drawer uses paper grain").toContain(
    "/paper-grain-light.webp"
  );
  expect(area[".places-area-popover"]?.boxShadow, "area drawer has paper shadow").not.toBe(
    "none"
  );
  await page.keyboard.press("Escape");

  await page.locator(".place-select").first().click();
  const popup = page.locator(".leaflet-popup");
  await expect(popup).toBeVisible();
  await page.waitForTimeout(350);
  const popupStyles = await readStyles([
    ".leaflet-popup-content-wrapper",
    ".leaflet-popup-content .place-name",
    ".leaflet-popup-content .place-card > .place-address",
    ".leaflet-popup-content .place-description",
    ".leaflet-popup-tip"
  ]);
  const wrapper = popupStyles[".leaflet-popup-content-wrapper"];
  expect(wrapper, "popup wrapper exists").not.toBeNull();
  if (!wrapper) return;
  expect(wrapper.backgroundColor, "popup wrapper uses note paper colour").toBe(
    "rgb(251, 246, 236)"
  );
  expect(wrapper.backgroundImage, "popup wrapper uses paper grain").toContain(
    "/paper-grain-light.webp"
  );
  expect(wrapper.borderRadius, "popup wrapper has hand-cut corners").not.toBe("0px");
  expect(wrapper.boxShadow, "popup wrapper has paper shadow").not.toBe("none");
  expect(
    popupStyles[".leaflet-popup-content .place-name"]?.fontFamily,
    "popup place name uses handwritten face"
  ).toContain("Nothing You Could Do");
  expect(
    popupStyles[".leaflet-popup-content .place-card > .place-address"]?.fontFamily,
    "popup address keeps body face"
  ).toContain("Miranda Sans");
  expect(
    popupStyles[".leaflet-popup-content .place-card > .place-address"]?.fontSize,
    "popup address has small-print font size"
  ).toBe("11.84px");
  expect(
    Number.parseFloat(
      popupStyles[".leaflet-popup-content .place-card > .place-address"]?.fontSize ?? "0"
    ),
    "popup address is smaller than the popup description"
  ).toBeLessThan(
    Number.parseFloat(popupStyles[".leaflet-popup-content .place-description"]?.fontSize ?? "0")
  );
  expect(
    popupStyles[".leaflet-popup-tip"]?.backgroundColor,
    "popup tip matches note paper"
  ).toBe("rgb(251, 246, 236)");

  await page.evaluate(() => {
    const button = document.querySelector<HTMLButtonElement>("footer [data-theme-cycle]");
    button?.click();
    button?.click();
  });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  const dark = await readStyles([
    ".places-sidebar",
    ".places-items .place-card",
    ".leaflet-popup-content-wrapper"
  ]);
  expect(dark[".places-sidebar"]?.backgroundColor, "dark paper sidebar").toBe("rgb(30, 26, 21)");
  expect(dark[".places-sidebar"]?.backgroundImage, "dark sidebar uses dark paper grain").toContain(
    "/paper-grain-dark.webp"
  );
  expect(dark[".places-items .place-card"]?.backgroundColor, "dark paper card").toBe(
    "rgb(42, 36, 29)"
  );
  expect(dark[".places-items .place-card"]?.backgroundImage, "dark card uses dark paper grain").toContain(
    "/paper-grain-dark.webp"
  );
  expect(
    dark[".leaflet-popup-content-wrapper"]?.backgroundColor,
    "dark popup uses dark note paper"
  ).toBe("rgb(42, 36, 29)");
  expect(
    dark[".leaflet-popup-content-wrapper"]?.backgroundImage,
    "dark popup uses dark paper grain"
  ).toContain("/paper-grain-dark.webp");
});

test("WEB-PLACES-007: loads map assets and requests tiles only on /places", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const tileRequests: string[] = [];
  const resourceUrls: string[] = [];
  page.on("request", (request) => resourceUrls.push(request.url()));
  await page.route("https://tile.openstreetmap.org/**", async (route) => {
    tileRequests.push(route.request().url());
    await route.fulfill({ status: 200, contentType: "image/png", body: TILE_PNG });
  });
  const journalAssets = () =>
    resourceUrls.filter((url) =>
      /paper-grain-(?:light|dark)\.webp|nothing-you-could-do\.woff2/i.test(url)
    );

  const projectsResponse = await page.goto("/projects");
  expect(projectsResponse?.status()).toBe(200);
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator(".leaflet-container")).toHaveCount(0);
  expect(tileRequests, "no tile requests on /projects").toEqual([]);
  const mapAssetsOnProjects = resourceUrls.filter((url) =>
    /leaflet|markercluster|tile\.openstreetmap\.org/i.test(url)
  );
  expect(mapAssetsOnProjects, "/projects loads no map assets").toEqual([]);
  expect(journalAssets(), "/projects loads no places paper texture or handwriting font").toEqual(
    []
  );

  const placesResponse = await page.goto("/places");
  expect(placesResponse?.status()).toBe(200);
  await expect(page.locator('[data-places-ready="true"]')).toHaveCount(1);
  await expect(page.locator(".leaflet-container")).toBeVisible();
  await expect.poll(() => tileRequests.length).toBeGreaterThan(0);
  await expect
    .poll(() => journalAssets().some((url) => url.includes("/paper-grain-light.webp")))
    .toBe(true);
  await expect
    .poll(() => journalAssets().some((url) => url.includes("/nothing-you-could-do.woff2")))
    .toBe(true);
});

test("WEB-PLACES-008: opens the mobile paper sheet at half with accessible snap controls and inert focus handling", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoReady(page, "/places");

  const html = page.locator("html");
  const sidebar = page.locator(".places-sidebar");
  const handle = page.locator("[data-places-sheet-handle]");
  const body = page.locator("[data-places-sheet-body]");

  await expect(html).toHaveAttribute("data-places-sheet", "active");
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "half");
  await expect(handle).toBeVisible();
  await expect(handle).toHaveAttribute("type", "button");
  await expect(handle).toHaveAttribute("aria-controls", "places-sidebar-body");
  await expect(handle).toHaveAttribute("aria-expanded", "true");
  await expect(handle).toHaveAttribute("aria-label", "Expand places list");
  expect(await body.evaluate((element) => (element as HTMLElement).inert)).toBe(false);
  await expect(body).not.toHaveAttribute("aria-hidden");
  await expect(page.locator(".site-footer")).toBeHidden();

  expect(
    await page.evaluate(() => {
      window.scrollTo(0, 400);
      return window.scrollY;
    }),
    "mobile sheet page does not scroll"
  ).toBe(0);

  await handle.click();
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "full");
  await expect(handle).toHaveAttribute("aria-expanded", "true");
  await expect(handle).toHaveAttribute("aria-label", "Collapse places list");

  await handle.click();
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "peek");
  await expect(handle).toHaveAttribute("aria-expanded", "false");
  await expect(handle).toHaveAttribute("aria-label", "Show places list");
  expect(await body.evaluate((element) => (element as HTMLElement).inert)).toBe(true);
  await expect(body).toHaveAttribute("aria-hidden", "true");
  await expect
    .poll(() => sidebar.evaluate((element) => element.getBoundingClientRect().height))
    .toBeLessThanOrEqual(57);
  const peekCard = await page.evaluate(() => {
    const sheet = document.querySelector<HTMLElement>(".places-sidebar")?.getBoundingClientRect();
    const sheetBody = document
      .querySelector<HTMLElement>("[data-places-sheet-body]")
      ?.getBoundingClientRect();
    const handleEl = document
      .querySelector<HTMLElement>("[data-places-sheet-handle]")
      ?.getBoundingClientRect();
    return sheet && sheetBody && handleEl
      ? {
          top: sheet.top,
          bottom: sheet.bottom,
          height: sheet.height,
          bodyHeight: sheetBody.height,
          handleTop: handleEl.top,
          handleBottom: handleEl.bottom,
          viewportHeight: window.innerHeight
        }
      : null;
  });
  expect(peekCard, "peek card measurements").not.toBeNull();
  if (peekCard) {
    expect(peekCard.height, "peek card is only the handle height").toBeCloseTo(56, 0);
    expect(peekCard.top, "peek card top").toBeCloseTo(peekCard.viewportHeight - 8 - 56, 0);
    expect(peekCard.bottom, "peek card bottom keeps the 8px gap").toBeCloseTo(
      peekCard.viewportHeight - 8,
      0
    );
    expect(peekCard.bodyHeight, "peek body collapses to zero height").toBe(0);
    expect(
      Math.abs(peekCard.handleTop - peekCard.top),
      "handle fills the peek card top"
    ).toBeLessThanOrEqual(1);
    expect(
      Math.abs(peekCard.handleBottom - peekCard.bottom),
      "handle fills the peek card bottom"
    ).toBeLessThanOrEqual(1);
  }
  expect(
    await page.evaluate(() => {
      const sheetBody = document.querySelector<HTMLElement>("[data-places-sheet-body]");
      sheetBody?.querySelector<HTMLElement>(".place-select")?.focus();
      return sheetBody?.contains(document.activeElement) ?? true;
    }),
    "inert body contents cannot receive focus at peek"
  ).toBe(false);

  await handle.focus();
  await page.keyboard.press("Enter");
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "half");
  await expect(handle).toHaveAttribute("aria-label", "Expand places list");
  expect(await body.evaluate((element) => (element as HTMLElement).inert)).toBe(false);
  await expect(body).not.toHaveAttribute("aria-hidden");

  await handle.focus();
  await page.keyboard.press("Space");
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "full");
  await expect(handle).toHaveAttribute("aria-label", "Collapse places list");
  await handle.focus();
  await page.keyboard.press("Space");
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "peek");
  await expect(handle).toHaveAttribute("aria-expanded", "false");
  expect(await body.evaluate((element) => (element as HTMLElement).inert)).toBe(true);
  await handle.focus();
  await page.keyboard.press("Enter");
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "half");
  await expect(handle).toHaveAttribute("aria-expanded", "true");

  const firstPlace = page.locator(".place-select").first();
  await firstPlace.focus();
  expect(
    await page.evaluate(() => document.activeElement?.classList.contains("place-select")),
    "place button is focusable while sheet is open"
  ).toBe(true);

  await page.evaluate(() => {
    document.querySelector<HTMLButtonElement>("[data-places-sheet-handle]")?.click();
  });
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "full");
  expect(
    await page.evaluate(() => document.activeElement?.classList.contains("place-select")),
    "expanding to full does not steal focus"
  ).toBe(true);

  await page.evaluate(() => {
    document.querySelector<HTMLButtonElement>("[data-places-sheet-handle]")?.click();
  });
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "peek");
  expect(
    await page.evaluate(() => document.activeElement?.matches("[data-places-sheet-handle]")),
    "collapsing from inside the body returns focus to the handle"
  ).toBe(true);
  expect(await body.evaluate((element) => (element as HTMLElement).inert)).toBe(true);

  await handle.focus();
  await page.keyboard.press("Tab");
  expect(
    await page.evaluate(() => {
      const sheetBody = document.querySelector<HTMLElement>("[data-places-sheet-body]");
      return sheetBody?.contains(document.activeElement) ?? false;
    }),
    "tab order skips the inert body at peek"
  ).toBe(false);
});

test("WEB-PLACES-008: keeps the sheet half open when selecting a place and reveals its popup above the sheet", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoReady(page, "/places");

  const sidebar = page.locator(".places-sidebar");
  const body = page.locator("[data-places-sheet-body]");
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "half");

  await page.locator(".place-select").first().click();
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "half");
  await expect(page.locator(".leaflet-popup:visible")).toHaveCount(1);
  expect(await body.evaluate((element) => (element as HTMLElement).inert)).toBe(false);
  await expect(body).not.toHaveAttribute("aria-hidden");
  expect(
    await page.evaluate(() => document.activeElement?.classList.contains("place-select")),
    "selecting from the list leaves focus on the place button"
  ).toBe(true);

  const selectedId = await page.locator(".place-item.is-selected").getAttribute("data-place-id");
  expect(selectedId, "selected place id").toBeTruthy();
  if (!selectedId) return;
  expect(new URL(page.url()).searchParams.get("place")).toBe(selectedId);

  const layout = await page.evaluate((placeId) => {
    const box = (element: Element | null) => {
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return {
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        right: rect.right,
        height: rect.height
      };
    };
    const header = document.querySelector("header.menubar")?.getBoundingClientRect();
    return {
      popup: box(document.querySelector(".leaflet-popup")),
      marker: box(document.querySelector(`[data-place-marker-id="${placeId}"]`)),
      sidebar: box(document.querySelector(".places-sidebar")),
      body: box(document.querySelector("[data-places-sheet-body]")),
      viewportHeight: window.innerHeight,
      headerBottom: header?.bottom ?? 0
    };
  }, selectedId);
  expect(layout.popup, "popup box").not.toBeNull();
  expect(layout.marker, "selected marker box").not.toBeNull();
  expect(layout.sidebar, "sheet box").not.toBeNull();
  expect(layout.body, "sheet body box").not.toBeNull();
  if (layout.popup && layout.marker && layout.sidebar && layout.body) {
    const available = layout.viewportHeight - layout.headerBottom;
    const fullHeight = Math.max(56, available - 12 - 8);
    const halfVisible = Math.min(
      fullHeight,
      Math.max(56 + 192, available * 0.55),
      Math.max(56, available - 8 - 200)
    );
    expect(layout.sidebar.top, "half sheet top").toBeCloseTo(
      layout.viewportHeight - 8 - halfVisible,
      0
    );
    expect(layout.sidebar.bottom, "half sheet bottom keeps the bottom gap").toBeCloseTo(
      layout.viewportHeight - 8,
      0
    );
    expect(layout.sidebar.height, "half sheet keeps its half height").toBeCloseTo(
      halfVisible,
      0
    );
    expect(layout.body.height, "half sheet body stays open").toBeCloseTo(halfVisible - 56, 0);
    expect(layout.popup.bottom, "popup stays above the half sheet").toBeLessThanOrEqual(
      layout.sidebar.top + 1
    );
    expect(layout.marker.bottom, "marker stays above the half sheet").toBeLessThanOrEqual(
      layout.sidebar.top + 1
    );
    expect(layout.popup.top).toBeGreaterThanOrEqual(0);
  }

  await page.locator(".leaflet-popup-close-button").click();
  await expect(page.locator(".leaflet-popup:visible")).toHaveCount(0);
  await expect(page.locator(".place-item.is-selected")).toHaveCount(0);
  await page.locator(`[data-place-marker-id="${selectedId}"]`).click();
  await expect(page.locator(".leaflet-popup:visible")).toHaveCount(1);
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "half");
  expect(
    await body.evaluate((element) => (element as HTMLElement).inert),
    "marker selection keeps the half sheet body active"
  ).toBe(false);

  await gotoReady(page, `/places?place=${encodeURIComponent(selectedId)}`);
  await expect(page.locator("html")).toHaveAttribute("data-places-sheet", "active");
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "half");
  await expect(page.locator(".leaflet-popup:visible")).toHaveCount(1);
  await expect(page.locator(".site-footer")).toBeHidden();
  expect(
    await body.evaluate((element) => (element as HTMLElement).inert),
    "URL-selected place starts with the half sheet body active"
  ).toBe(false);
  await expect(body).not.toHaveAttribute("aria-hidden");
});

test("WEB-PLACES-008: recomputes sheet geometry on resize and restores the mobile snap across the desktop breakpoint", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoReady(page, "/places");

  const html = page.locator("html");
  const sidebar = page.locator(".places-sidebar");
  const handle = page.locator("[data-places-sheet-handle]");
  await handle.click();
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "full");

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(html).not.toHaveAttribute("data-places-sheet", "active");
  await expect
    .poll(() => sidebar.evaluate((element) => getComputedStyle(element).position))
    .toBe("absolute");
  await expect(handle).toBeHidden();
  await expect(page.locator(".site-footer")).toBeVisible();
  expect(
    await sidebar.evaluate((element) => getComputedStyle(element).boxShadow),
    "desktop sidebar keeps no floating shadow"
  ).toBe("none");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(html).toHaveAttribute("data-places-sheet", "active");
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "full");
  await expect(handle).toBeVisible();
  await expect(page.locator(".site-footer")).toBeHidden();

  const fullMetrics = await page.evaluate(() => {
    const header = document.querySelector("header.menubar")?.getBoundingClientRect();
    const sheet = document.querySelector(".places-sidebar")?.getBoundingClientRect();
    return header && sheet
      ? { headerBottom: header.bottom, sheetTop: sheet.top, sheetHeight: sheet.height }
      : null;
  });
  expect(fullMetrics).not.toBeNull();
  if (fullMetrics) {
    expect(Math.abs(fullMetrics.sheetTop - (fullMetrics.headerBottom + 12))).toBeLessThanOrEqual(2);
  }

  await page.setViewportSize({ width: 390, height: 640 });
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "full");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const header = document.querySelector("header.menubar")?.getBoundingClientRect();
        const sheet = document.querySelector(".places-sidebar")?.getBoundingClientRect();
        if (!header || !sheet) return Number.POSITIVE_INFINITY;
        return Math.abs(sheet.height - (window.innerHeight - header.bottom - 12 - 8));
      })
    )
    .toBeLessThanOrEqual(2);
  const resized = await page.evaluate(() => {
    const header = document.querySelector("header.menubar")?.getBoundingClientRect();
    const sheet = document.querySelector(".places-sidebar")?.getBoundingClientRect();
    const sheetBody = document.querySelector("[data-places-sheet-body]")?.getBoundingClientRect();
    return header && sheet && sheetBody
      ? {
          headerBottom: header.bottom,
          sheetTop: sheet.top,
          sheetBottom: sheet.bottom,
          sheetHeight: sheet.height,
          bodyHeight: sheetBody.height,
          viewportHeight: window.innerHeight
        }
      : null;
  });
  expect(resized).not.toBeNull();
  if (resized) {
    const expectedFullHeight = resized.viewportHeight - resized.headerBottom - 12 - 8;
    expect(Math.abs(resized.sheetHeight - expectedFullHeight)).toBeLessThanOrEqual(2);
    expect(Math.abs(resized.sheetTop - (resized.headerBottom + 12))).toBeLessThanOrEqual(2);
    expect(
      Math.abs(resized.sheetBottom - (resized.viewportHeight - 8)),
      "full sheet keeps its bottom inset"
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs(resized.bodyHeight - (expectedFullHeight - 56)),
      "full sheet body height"
    ).toBeLessThanOrEqual(1);
  }

  await expect
    .poll(() =>
      page.evaluate(() => {
        const stage = document
          .querySelector<HTMLElement>(".places-map-stage")
          ?.getBoundingClientRect();
        if (!stage) return false;
        const markers = Array.from(
          document.querySelectorAll<HTMLElement>(".marker-cluster, .place-marker")
        );
        return (
          markers.length > 0 &&
          markers.every((marker) => {
            const rect = marker.getBoundingClientRect();
            return (
              rect.width > 0 &&
              rect.left >= -1 &&
              rect.right <= window.innerWidth + 1 &&
              rect.top >= stage.top - 1 &&
              rect.bottom <= stage.bottom + 1
            );
          })
        );
      })
    )
    .toBe(true);

  await handle.click();
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "peek");
  await handle.click();
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "half");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const sheet = document.querySelector<HTMLElement>(".places-sidebar");
        if (!sheet || sheet.dataset.sheetSnap !== "half") return false;
        const sheetTop = sheet.getBoundingClientRect().top;
        const markers = Array.from(
          document.querySelectorAll<HTMLElement>(".marker-cluster, .place-marker")
        );
        return (
          markers.length > 0 &&
          markers.every((marker) => marker.getBoundingClientRect().bottom <= sheetTop + 1)
        );
      })
    )
    .toBe(true);
});

test("WEB-PLACES-008: treats a degenerate half snap as collapsed and skips it in the snap cycle", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await gotoReady(page, "/places");

  const sidebar = page.locator(".places-sidebar");
  const handle = page.locator("[data-places-sheet-handle]");
  const body = page.locator("[data-places-sheet-body]");

  await expect(sidebar).toHaveAttribute("data-sheet-snap", "half");
  await expect(handle).toHaveAttribute("aria-expanded", "false");
  await expect(handle).toHaveAttribute("aria-label", "Show places list");
  expect(await body.evaluate((element) => (element as HTMLElement).inert)).toBe(true);
  await expect(body).toHaveAttribute("aria-hidden", "true");

  const collapsed = await page.evaluate(() => {
    const sheet = document.querySelector<HTMLElement>(".places-sidebar")?.getBoundingClientRect();
    const sheetBody = document
      .querySelector<HTMLElement>("[data-places-sheet-body]")
      ?.getBoundingClientRect();
    return sheet && sheetBody
      ? { height: sheet.height, bodyHeight: sheetBody.height, bottom: sheet.bottom }
      : null;
  });
  expect(collapsed).not.toBeNull();
  if (collapsed) {
    expect(collapsed.height, "degenerate half renders as the 56px peek card").toBeCloseTo(56, 0);
    expect(collapsed.bodyHeight, "degenerate half body is collapsed").toBe(0);
    expect(collapsed.bottom, "degenerate card keeps bottom gap").toBeCloseTo(320 - 8, 0);
  }

  await handle.click();
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "full");
  await expect(handle).toHaveAttribute("aria-expanded", "true");
  await expect(handle).toHaveAttribute("aria-label", "Collapse places list");
  expect(await body.evaluate((element) => (element as HTMLElement).inert)).toBe(false);
  await expect(body).not.toHaveAttribute("aria-hidden");

  await handle.click();
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "peek");
  await handle.click();
  await expect(sidebar, "click cycle skips degenerate half").toHaveAttribute(
    "data-sheet-snap",
    "full"
  );
  await handle.focus();
  await page.keyboard.press("Space");
  await expect(sidebar, "keyboard cycle skips degenerate half").toHaveAttribute(
    "data-sheet-snap",
    "peek"
  );

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "peek");
  await handle.click();
  await expect(sidebar, "half is reachable again on a tall viewport").toHaveAttribute(
    "data-sheet-snap",
    "half"
  );
  await expect(handle).toHaveAttribute("aria-expanded", "true");
  await expect(handle).toHaveAttribute("aria-label", "Expand places list");
  expect(await body.evaluate((element) => (element as HTMLElement).inert)).toBe(false);

  await page.setViewportSize({ width: 568, height: 320 });
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "half");
  await expect(handle).toHaveAttribute("aria-expanded", "false");
  await expect(handle).toHaveAttribute("aria-label", "Show places list");
  expect(
    await body.evaluate((element) => (element as HTMLElement).inert),
    "shrinking while half open collapses the hidden body"
  ).toBe(true);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "half");
  await expect(handle).toHaveAttribute("aria-expanded", "true");
  await expect(handle).toHaveAttribute("aria-label", "Expand places list");
  expect(await body.evaluate((element) => (element as HTMLElement).inert)).toBe(false);
});

test("WEB-PLACES-008: keeps the area picker operable inside the open mobile sheet", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoReady(page, "/places");

  const sidebar = page.locator(".places-sidebar");
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "half");
  await openFilters(page);
  const trigger = page.locator("[data-places-area-trigger]");
  await trigger.click();
  const popover = page.locator("[data-places-area-popover]");
  await expect(popover).toBeVisible();
  await expect(popover.locator('input[type="radio"][name="area"]').first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(popover).toBeHidden();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");

  await trigger.click();
  await expect(popover).toBeVisible();
  await page.locator("[data-places-sheet-handle]").click();
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "full");
  await page.locator("[data-places-sheet-handle]").click();
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "peek");
  await expect(popover).toBeHidden();
  await page.locator("[data-places-sheet-handle]").click();
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "half");
  await expect(popover).toBeHidden();

  await trigger.click();
  await expect(popover).toBeVisible();
  await page.setViewportSize({ width: 568, height: 320 });
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "half");
  await expect(page.locator("[data-places-sheet-handle]")).toHaveAttribute(
    "aria-expanded",
    "false"
  );
  await expect(popover, "collapsing the sheet on resize closes the area popover").toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "half");
  await expect(page.locator("[data-places-sheet-handle]")).toHaveAttribute(
    "aria-expanded",
    "true"
  );
  await expect(popover, "area popover stays closed after the sheet reopens").toBeHidden();
});

test("WEB-PLACES-009: drags the handle between snaps with clamping, nearest snapping and click suppression", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoReady(page, "/places");

  const sidebar = page.locator(".places-sidebar");
  const handle = page.locator("[data-places-sheet-handle]");
  const body = page.locator("[data-places-sheet-body]");
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "half");

  const dragHandleBy = async (deltaY: number, stepDelay = 0, steps = 12) => {
    const box = await handle.boundingBox();
    expect(box, "handle bounding box").not.toBeNull();
    if (!box) return;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let step = 1; step <= steps; step += 1) {
      await page.mouse.move(x, y + (deltaY * step) / steps);
      if (stepDelay > 0) await page.waitForTimeout(stepDelay);
    }
    await page.mouse.up();
  };

  const startBox = await handle.boundingBox();
  expect(startBox).not.toBeNull();
  if (startBox) {
    const x = startBox.x + startBox.width / 2;
    const y = startBox.y + startBox.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - 600, { steps: 10 });
    await expect(sidebar).toHaveAttribute("data-sheet-dragging", "true");
    const during = await sidebar.evaluate((element) => {
      const header = document.querySelector("header.menubar")?.getBoundingClientRect();
      const sheetBody = document
        .querySelector<HTMLElement>("[data-places-sheet-body]")
        ?.getBoundingClientRect();
      return {
        visibleHeight: Number.parseFloat(
          element.style.getPropertyValue("--places-sheet-visible-height")
        ),
        bodyHeight: sheetBody?.height ?? 0,
        expectedFull:
          header !== undefined ? window.innerHeight - header.bottom - 12 - 8 : 0
      };
    });
    expect(during.visibleHeight, "drag clamps at full visible height").toBeCloseTo(
      during.expectedFull,
      0
    );
    expect(
      Math.abs(during.bodyHeight - (during.expectedFull - 56)),
      "body height follows drag progress"
    ).toBeLessThanOrEqual(1);
    await page.mouse.up();
  }
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "full");
  await expect(sidebar).not.toHaveAttribute("data-sheet-dragging", "true");
  await page.waitForTimeout(60);
  await expect(sidebar, "drag release suppresses the synthetic click").toHaveAttribute(
    "data-sheet-snap",
    "full"
  );
  await page.waitForTimeout(320);

  await dragHandleBy(900);
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "peek");
  expect(await body.evaluate((element) => (element as HTMLElement).inert)).toBe(true);
  await expect
    .poll(() => sidebar.evaluate((element) => element.getBoundingClientRect().height))
    .toBeLessThanOrEqual(57);

  const peekBox = await handle.boundingBox();
  expect(peekBox).not.toBeNull();
  if (peekBox) {
    expect(Math.abs(peekBox.y + peekBox.height - (844 - 8))).toBeLessThanOrEqual(3);
  }
  const peekGeometry = await page.evaluate(() => {
    const sheet = document.querySelector<HTMLElement>(".places-sidebar")?.getBoundingClientRect();
    const sheetBody = document
      .querySelector<HTMLElement>("[data-places-sheet-body]")
      ?.getBoundingClientRect();
    return sheet && sheetBody
      ? { top: sheet.top, bottom: sheet.bottom, height: sheet.height, bodyHeight: sheetBody.height }
      : null;
  });
  expect(peekGeometry).not.toBeNull();
  if (peekGeometry) {
    expect(peekGeometry.height, "dragged peek card is only the handle").toBeCloseTo(56, 0);
    expect(peekGeometry.bottom, "dragged peek card keeps the bottom gap").toBeCloseTo(844 - 8, 0);
    expect(peekGeometry.top).toBeCloseTo(844 - 8 - 56, 0);
    expect(peekGeometry.bodyHeight, "dragged peek body collapses").toBe(0);
  }

  await dragHandleBy(-140, 30);
  await expect(sidebar, "short slow drag from peek snaps back to peek").toHaveAttribute(
    "data-sheet-snap",
    "peek"
  );
  expect(await body.evaluate((element) => (element as HTMLElement).inert)).toBe(true);
  await page.waitForTimeout(320);

  await dragHandleBy(-300, 40, 20);
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "half");
  await page.waitForTimeout(320);

  await handle.click();
  await expect(sidebar, "normal click still cycles after dragging").toHaveAttribute(
    "data-sheet-snap",
    "full"
  );
  await handle.click();
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "peek");
  await handle.click();
  await expect(sidebar).toHaveAttribute("data-sheet-snap", "half");
  await page.waitForTimeout(320);

  const cancelled = await page.evaluate(() => {
    const handleElement = document.querySelector<HTMLButtonElement>("[data-places-sheet-handle]");
    if (!handleElement) return null;
    const eventAt = (type: string, clientY: number) =>
      new PointerEvent(type, {
        pointerId: 42,
        pointerType: "touch",
        isPrimary: true,
        button: 0,
        buttons: type === "pointerup" ? 0 : 1,
        clientY,
        bubbles: true,
        cancelable: true
      });
    handleElement.dispatchEvent(eventAt("pointerdown", 400));
    handleElement.dispatchEvent(eventAt("pointermove", 100));
    handleElement.dispatchEvent(eventAt("pointercancel", 100));
    const sidebarElement = document.querySelector<HTMLElement>(".places-sidebar");
    return {
      snap: sidebarElement?.dataset.sheetSnap ?? "",
      dragging: sidebarElement?.dataset.sheetDragging ?? ""
    };
  });
  expect(cancelled, "pointercancel dispatch result").not.toBeNull();
  expect(cancelled?.snap, "cancelled drag snaps to nearest with zero velocity").toBe("full");
  expect(cancelled?.dragging, "cancelled drag clears dragging state").toBe("");
  await handle.click();
  await expect(sidebar, "pointercancel does not suppress the next click").toHaveAttribute(
    "data-sheet-snap",
    "peek"
  );
  await page.waitForTimeout(320);

  const touchDrag = await page.evaluate(() => {
    const handleElement = document.querySelector<HTMLButtonElement>("[data-places-sheet-handle]");
    if (!handleElement) return null;
    const eventAt = (type: string, clientY: number) =>
      new PointerEvent(type, {
        pointerId: 43,
        pointerType: "touch",
        isPrimary: true,
        button: 0,
        buttons: type === "pointerup" ? 0 : 1,
        clientY,
        bubbles: true,
        cancelable: true
      });
    handleElement.dispatchEvent(eventAt("pointerdown", 500));
    handleElement.dispatchEvent(eventAt("pointermove", -500));
    handleElement.dispatchEvent(eventAt("pointerup", -500));
    const sidebarElement = document.querySelector<HTMLElement>(".places-sidebar");
    return {
      snap: sidebarElement?.dataset.sheetSnap ?? "",
      dragging: sidebarElement?.dataset.sheetDragging ?? ""
    };
  });
  expect(touchDrag, "touch drag dispatch result").not.toBeNull();
  expect(touchDrag?.snap, "touch drag clamps at full").toBe("full");
  expect(touchDrag?.dragging).toBe("");
  await handle.focus();
  await page.keyboard.press("Space");
  await expect(sidebar, "keyboard activation works immediately after a touch drag").toHaveAttribute(
    "data-sheet-snap",
    "peek"
  );
});

test("WEB-PLACES-007: keeps the mobile sheet legible in both themes and disables its transition under reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await gotoReady(page, "/places");
  await expect(page.locator("html")).toHaveAttribute("data-places-sheet", "active");

  const motion = await page.evaluate(() => {
    const sidebar = document.querySelector<HTMLElement>(".places-sidebar");
    const handle = document.querySelector<HTMLElement>("[data-places-sheet-handle]");
    return {
      sidebar: sidebar ? getComputedStyle(sidebar).transitionDuration : "",
      handle: handle ? getComputedStyle(handle).transitionDuration : ""
    };
  });
  expect(motion.sidebar, "sheet snap transition disabled under reduced motion").toBe("0s");
  expect(motion.handle, "handle interaction transition disabled under reduced motion").toBe("0s");

  const handle = page.locator("[data-places-sheet-handle]");
  await handle.focus();
  await expectFocusVisible(handle, "mobile sheet handle");

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const light = await page.evaluate(() => {
    const sidebar = document.querySelector<HTMLElement>(".places-sidebar");
    const title = document.querySelector<HTMLElement>(".places-title");
    if (!sidebar || !title) return null;
    const style = getComputedStyle(sidebar);
    return {
      background: style.backgroundColor,
      backgroundImage: style.backgroundImage,
      boxShadow: style.boxShadow,
      borderRadius: style.borderRadius,
      titleColor: getComputedStyle(title).color
    };
  });
  expect(light).not.toBeNull();
  if (light) {
    expect(light.background).toBe("rgb(244, 238, 226)");
    expect(light.backgroundImage).toContain("paper-grain-light.webp");
    expect(light.boxShadow).not.toBe("none");
    expect(light.borderRadius).not.toBe("0px");
    expect(contrastRatio(light.titleColor, light.background)).toBeGreaterThanOrEqual(4.5);
  }

  await page.evaluate(() => {
    (window as unknown as { setThemePreference: (preference: string) => void }).setThemePreference(
      "dark"
    );
  });
  const dark = await page.evaluate(() => {
    const sidebar = document.querySelector<HTMLElement>(".places-sidebar");
    const title = document.querySelector<HTMLElement>(".places-title");
    if (!sidebar || !title) return null;
    const style = getComputedStyle(sidebar);
    return {
      background: style.backgroundColor,
      backgroundImage: style.backgroundImage,
      boxShadow: style.boxShadow,
      titleColor: getComputedStyle(title).color
    };
  });
  expect(dark).not.toBeNull();
  if (dark) {
    expect(dark.background).toBe("rgb(30, 26, 21)");
    expect(dark.backgroundImage).toContain("paper-grain-dark.webp");
    expect(dark.boxShadow).not.toBe("none");
    expect(contrastRatio(dark.titleColor, dark.background)).toBeGreaterThanOrEqual(4.5);
  }
});
