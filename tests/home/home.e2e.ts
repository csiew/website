import { expect, test, type Page } from "@playwright/test";

const STANZA_COPY = [
  "I'm Clarence Siew, a software engineer in Melbourne. I build web apps, services, and browser extensions. I also occasionally experiment with mobile and desktop apps and Linux distributions.",
  "I started coding at ten with Windows batch scripts. These days I spend my time exploring frontend architecture, making small technical obsessions useful, and learning through side projects.",
  "I grew up in sunny Penang, Malaysia, and now call Melbourne home. This site is where I collect what I've built and what I've learned along the way."
];

const KEY_GLYPHS = [
  { name: "flinders-street-station", target: "Melbourne" },
  { name: "browser-panel", target: "browser extensions" },
  { name: "flask", target: "experiment" },
  { name: "terminal", target: "coding" },
  { name: "penang-island", target: "Penang" },
  { name: "archive", target: "collect" }
];

const KEY_GLYPH_NAMES = KEY_GLYPHS.map((glyph) => glyph.name);

const normalized = (value: string | null | undefined) => (value ?? "").replace(/\s+/g, " ").trim();

async function stanzaTexts(page: Page): Promise<string[]> {
  const raw = await page.locator(".home-stanza p").allTextContents();
  return raw.map(normalized);
}

async function waitForGlyphs(page: Page): Promise<void> {
  await expect(page.locator(".home-glyph").first()).toBeAttached();
}

async function stateSnapshot(page: Page): Promise<string> {
  return page.evaluate(() => {
    const entries = (storage: Storage) =>
      Object.keys(storage)
        .sort()
        .map((key) => [key, storage.getItem(key)]);
    return JSON.stringify({
      url: location.href,
      history: history.length,
      local: entries(localStorage),
      session: entries(sessionStorage)
    });
  });
}

async function posterSnapshot(page: Page): Promise<string> {
  return page.evaluate(() => {
    const round = (value: number) => Math.round(value * 10) / 10;
    const poster = document.querySelector<HTMLElement>(".home-poster");
    const glyphRects = [...document.querySelectorAll<SVGElement>(".home-glyph")]
      .map((glyph) => {
        const rect = glyph.getBoundingClientRect();
        return [
          glyph.getAttribute("data-glyph") ?? "",
          round(rect.left + window.scrollX),
          round(rect.top + window.scrollY),
          round(rect.width),
          round(rect.height)
        ].join("|");
      })
      .join(";");
    return JSON.stringify({
      html: poster?.innerHTML ?? "",
      glyphRects
    });
  });
}

async function contactCardSnapshot(page: Page) {
  const card = page.locator(".home-poster > section#contact.home-contact-card");
  await expect(card).toBeVisible();
  const cardStyle = await card.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      backgroundColor: style.backgroundColor,
      leatherBase: style.getPropertyValue("--leather-base").trim(),
      rim: style.getPropertyValue("--rim").trim(),
      sheen: style.getPropertyValue("--leather-sheen").trim(),
      backgroundImage: style.backgroundImage,
      color: style.color
    };
  });
  const titleColor = await card
    .locator("h2.home-contact-card-title")
    .evaluate((element) => getComputedStyle(element).color);
  const linkColor = await card
    .locator(".home-contact-links a")
    .first()
    .evaluate((element) => getComputedStyle(element).color);
  const tiles = await card.locator(".home-contact-links a").evaluateAll((links) =>
    links.map((element) => {
      const style = getComputedStyle(element);
      return {
        backgroundColor: style.backgroundColor,
        patch: style.getPropertyValue("--patch").trim(),
        rim: style.getPropertyValue("--rim").trim(),
        sheen: style.getPropertyValue("--leather-sheen").trim(),
        backgroundImage: style.backgroundImage,
        texture: style.getPropertyValue("--leather-texture").trim()
      };
    })
  );
  const stitches = await card.evaluate((element) => {
    const read = (svg: Element | null) => {
      if (!svg) return null;
      const base = svg.querySelector(".stitch-base");
      return {
        thread: getComputedStyle(svg).getPropertyValue("--thread").trim(),
        stroke: base ? getComputedStyle(base).stroke : ""
      };
    };
    return {
      card: read(element.querySelector(":scope > .home-contact-stitch")),
      tile: read(element.querySelector(".home-contact-links a > .home-contact-stitch"))
    };
  });
  return { cardStyle, titleColor, linkColor, tiles, stitches };
}

const DARK_CARD_TINT = "linear-gradient(#120b07cc, #120b07cc)";
const DARK_TILE_TINT = "linear-gradient(#120b0799, #120b0799)";

function expectDarkContactStyles(snapshot: Awaited<ReturnType<typeof contactCardSnapshot>>) {
  expect(snapshot.cardStyle.backgroundColor).toBe("rgb(61, 50, 38)");
  expect(snapshot.cardStyle.leatherBase).toBe("#3d3226");
  expect(snapshot.cardStyle.rim).toBe("#9a6f43");
  expect(snapshot.cardStyle.sheen.endsWith(DARK_CARD_TINT), "card dark tint is the last sheen layer").toBe(true);
  expect(snapshot.cardStyle.backgroundImage).toContain("/leather-card.webp");
  expect(snapshot.cardStyle.color).toBe("rgb(243, 239, 230)");
  expect(snapshot.titleColor).toBe("rgb(230, 200, 147)");
  expect(snapshot.linkColor).toBe("rgb(243, 239, 230)");
  expect(snapshot.tiles).toHaveLength(6);
  for (const [index, tile] of snapshot.tiles.entries()) {
    expect(tile.backgroundColor).toBe("rgb(76, 49, 29)");
    expect(tile.patch).toBe("#4c311d");
    expect(tile.rim).toBe("#8b6239");
    expect(tile.sheen.endsWith(DARK_TILE_TINT), "tile dark tint is the last sheen layer").toBe(true);
    expect(tile.texture).toContain(`/leather-tile-${index + 2}.webp`);
    expect(tile.backgroundImage).toContain(`/leather-tile-${index + 2}.webp`);
  }
  expect(snapshot.stitches.card?.thread, "card stitch thread is set").toBeTruthy();
  expect(snapshot.stitches.card?.stroke, "card stitch stroke resolves").toBeTruthy();
  expect(snapshot.stitches.tile?.thread, "tile stitch thread is set").toBeTruthy();
  expect(snapshot.stitches.tile?.stroke, "tile stitch stroke resolves").toBeTruthy();
}

test("WEB-HOME-001: shows the three-stanza prose homepage under the yellow Home tab without the old outline", async ({ page }) => {
  await page.goto("/");

  const heading = page.locator("h1");
  await expect(heading).toHaveCount(1);
  await expect(heading).toHaveClass(/\bsr-only\b/);
  await expect(heading).toHaveText(/Clarence Siew/);

  await expect(page.locator(".home-poster")).toHaveCount(1);
  await expect(page.locator(".home-stanza")).toHaveCount(3);
  expect(await stanzaTexts(page)).toEqual(STANZA_COPY);
  await expect(page.locator(".home-poster .home-contact-card a")).toHaveCount(6);

  await expect(page.getByRole("navigation", { name: "Site outline" })).toHaveCount(0);
  await expect(page.locator("[data-outline-node]")).toHaveCount(0);
  await expect(page.locator("article.about")).toHaveCount(0);

  const nav = page.getByRole("navigation", { name: "Primary" });
  const homeTab = nav.getByRole("link", { name: "Home", exact: true });
  await expect(homeTab).toHaveAttribute("aria-current", "page");

  const header = page.locator("header.menubar");
  const pageColour = await header.evaluate((element) => getComputedStyle(element).getPropertyValue("--page-colour").trim());
  expect(pageColour).toBe("#f4d23c");
  await expect(page.locator(".menubar-sheet")).toBeVisible();
  await expect(page.locator(".menubar-sheet[data-ready]")).toHaveCount(1);

  const fonts = await page.evaluate(() => ({
    body: getComputedStyle(document.body).fontFamily,
    display: getComputedStyle(document.querySelector(".home-stanza")).fontFamily,
    loaded: document.fonts.check('400 16px "Miranda Sans"')
  }));
  expect(fonts.body, "body font").toContain("Miranda Sans");
  expect(fonts.display, "display font").toContain("Miranda Sans");
  expect(fonts.loaded, "Miranda Sans loaded").toBe(true);

  const bodyBackground = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bodyBackground).toBe("rgb(255, 255, 255)");
  const mainBackground = await page
    .locator("main")
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(mainBackground).toBe("rgb(255, 255, 255)");

  await expect(page.locator("footer [data-shape-shuffle]")).toHaveCount(0);
});

test("WEB-HOME-002: places six word-adjacent glyphs within key phrases without changing the readable text", async ({ page }) => {
  await page.goto("/");
  await waitForGlyphs(page);

  const report = await page.evaluate(
    ({ expectedGlyphs, expectedStanzas }) => {
      const normalize = (value: string | null | undefined) => (value ?? "").replace(/\s+/g, " ").trim();
      const issues: string[] = [];
      const expectedNames = expectedGlyphs.map((glyph) => glyph.name);
      const expectedTargets = expectedGlyphs.map((glyph) => glyph.target);

      const glyphs = [...document.querySelectorAll<SVGElement>("svg.glyph.home-glyph")];
      if (glyphs.length !== 6) {
        issues.push(`expected 6 svg.glyph.home-glyph, found ${glyphs.length}`);
      }

      const glyphValues = glyphs.map((glyph) => glyph.getAttribute("data-glyph") ?? "");
      if (JSON.stringify(glyphValues) !== JSON.stringify(expectedNames)) {
        issues.push(`glyph order ${JSON.stringify(glyphValues)}`);
      }

      glyphs.forEach((glyph, index) => {
        const value = glyphValues[index];
        if (glyph.getAttribute("aria-hidden") !== "true") {
          issues.push(`${value} missing aria-hidden="true"`);
        }
        if (glyph.getAttribute("focusable") !== "false") {
          issues.push(`${value} missing focusable="false"`);
        }
        const rect = glyph.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) {
          issues.push(`${value} has zero size ${rect.width}x${rect.height}`);
        }
        const key = glyph.closest<HTMLElement>(".home-key");
        if (!key) {
          issues.push(`${value} not inside .home-key`);
          return;
        }
        if (key.firstElementChild !== glyph) {
          issues.push(`${value} is not the first element child of .home-key`);
        }
        const target = expectedTargets[index] ?? "";
        const keyText = normalize(key.textContent);
        if (keyText !== target) {
          issues.push(`${value} key text "${keyText}" does not equal "${target}"`);
        }
      });

      if (document.querySelectorAll(".home-key-start").length !== 0) {
        issues.push(".home-key-start elements remain");
      }

      const keys = [...document.querySelectorAll<HTMLElement>(".home-key")];
      if (keys.length !== 6) {
        issues.push(`expected 6 .home-key, found ${keys.length}`);
      }
      const keyTexts = keys.map((key) => normalize(key.textContent));
      if (JSON.stringify(keyTexts) !== JSON.stringify(expectedTargets)) {
        issues.push(`key target texts ${JSON.stringify(keyTexts)}`);
      }

      if (document.querySelectorAll(".home-shape").length > 0) {
        issues.push(".home-shape elements remain");
      }
      if (document.querySelectorAll(".home-word").length > 0) {
        issues.push(".home-word elements remain");
      }
      const shuffleScripts = [...document.scripts].filter((script) =>
        /home-shapes|shuffle/i.test(`${script.src} ${script.textContent ?? ""}`)
      );
      if (shuffleScripts.length > 0) {
        issues.push("shuffle script elements found");
      }

      const stanzas = [...document.querySelectorAll<HTMLElement>(".home-stanza p")].map((paragraph) =>
        normalize(paragraph.textContent)
      );
      if (JSON.stringify(stanzas) !== JSON.stringify(expectedStanzas)) {
        issues.push(`stanza texts ${JSON.stringify(stanzas)}`);
      }

      return { issues, glyphCount: glyphs.length, keyCount: keys.length, stanzaTexts: stanzas };
    },
    {
      expectedGlyphs: KEY_GLYPHS,
      expectedStanzas: STANZA_COPY
    }
  );

  expect(report.issues).toEqual([]);
  expect(report.glyphCount).toBe(6);
  expect(report.keyCount).toBe(6);
  expect(report.stanzaTexts).toEqual(STANZA_COPY);
  expect(await stanzaTexts(page)).toEqual(STANZA_COPY);
});

test("WEB-HOME-003: renders glyphs statically without shuffle or storage changes", async ({ page, browser }) => {
  await page.goto("/");
  await waitForGlyphs(page);

  const initialPoster = await posterSnapshot(page);
  const initialState = await stateSnapshot(page);

  await page.locator(".home-stanza").nth(1).locator("p").click();
  expect(await posterSnapshot(page)).toBe(initialPoster);
  expect(await stateSnapshot(page)).toBe(initialState);

  await expect(page.locator("footer [data-shape-shuffle]")).toHaveCount(0);
  await page.goto("/projects");
  await expect(page.locator("footer [data-shape-shuffle]")).toHaveCount(0);

  const context = await browser.newContext({ javaScriptEnabled: false });
  const plain = await context.newPage();
  try {
    await plain.goto("/");
    await expect(plain.locator(".home-stanza")).toHaveCount(3);
    await expect(plain.locator("svg.glyph.home-glyph")).toHaveCount(6);
    const values = await plain
      .locator("svg.glyph.home-glyph")
      .evaluateAll((glyphs) => glyphs.map((glyph) => glyph.getAttribute("data-glyph")));
    expect(values).toEqual(KEY_GLYPH_NAMES);
    await expect(plain.locator(".home-shape")).toHaveCount(0);
    expect(await stanzaTexts(plain)).toEqual(STANZA_COPY);

    const nav = plain.getByRole("navigation", { name: "Primary" });
    const projects = nav.getByRole("link", { name: "Projects", exact: true });
    await expect(projects).toBeVisible();
    await projects.click();
    await expect(plain).toHaveURL(/\/projects\/?$/);
  } finally {
    await context.close();
  }
});

test("WEB-HOME-004: fits the poster without horizontal overflow from 320px to 1920px", async ({ page }) => {
  const viewports: [number, number][] = [
    [320, 568],
    [390, 844],
    [700, 800],
    [701, 800],
    [768, 1024],
    [1024, 768],
    [1440, 900],
    [1920, 1080]
  ];

  for (const [width, height] of viewports) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await waitForGlyphs(page);

    const issues = await page.evaluate(
      ({ viewportWidth, expectedStanzas }) => {
        const normalize = (value: string | null | undefined) => (value ?? "").replace(/\s+/g, " ").trim();
        const problems: string[] = [];
        const doc = document.documentElement;

        if (doc.scrollWidth > window.innerWidth) {
          problems.push(`document scrollWidth ${doc.scrollWidth} > innerWidth ${window.innerWidth}`);
        }

        const poster = document.querySelector<HTMLElement>(".home-poster");
        if (!poster) {
          problems.push(".home-poster missing");
          return problems;
        }

        const posterRect = poster.getBoundingClientRect();
        if (posterRect.width > window.innerWidth + 1) {
          problems.push(`poster width ${posterRect.width} > innerWidth ${window.innerWidth}`);
        }

        const stanzas = [...document.querySelectorAll<HTMLElement>(".home-stanza")];
        if (stanzas.length !== 3) {
          problems.push(`expected 3 stanzas, found ${stanzas.length}`);
        }

        const glyphs = [...document.querySelectorAll<SVGElement>(".home-glyph")];
        if (glyphs.length !== 6) {
          problems.push(`expected 6 glyphs, found ${glyphs.length}`);
        }

        if (document.querySelectorAll(".home-key-start").length !== 0) {
          problems.push(".home-key-start elements remain");
        }

        for (const glyph of glyphs) {
          const glyphRect = glyph.getBoundingClientRect();
          if (glyphRect.width <= 0 || glyphRect.height <= 0) {
            problems.push(`glyph ${glyph.getAttribute("data-glyph")} has zero size`);
          }
          if (glyphRect.left < -0.5 || glyphRect.right > window.innerWidth + 0.5) {
            problems.push(
              `glyph ${glyph.getAttribute("data-glyph")} outside viewport horizontally ${glyphRect.left}..${glyphRect.right}`
            );
          }
          const stanza = glyph.closest<HTMLElement>(".home-stanza");
          if (!stanza) {
            problems.push(`glyph ${glyph.getAttribute("data-glyph")} outside .home-stanza`);
          } else {
            const stanzaRect = stanza.getBoundingClientRect();
            if (
              glyphRect.left < stanzaRect.left - 0.5 ||
              glyphRect.right > stanzaRect.right + 0.5 ||
              glyphRect.top < stanzaRect.top - 1 ||
              glyphRect.bottom > stanzaRect.bottom + 1
            ) {
              problems.push(
                `glyph ${glyph.getAttribute("data-glyph")} outside stanza ${stanzaRect.left}..${stanzaRect.right} / ${stanzaRect.top}..${stanzaRect.bottom}`
              );
            }
          }
        }

        stanzas.forEach((stanza, index) => {
          const expectedText = expectedStanzas[index] ?? "";
          const actualText = normalize(stanza.querySelector("p")?.textContent);
          if (actualText !== expectedText) {
            problems.push(`stanza ${index} text differs from approved copy`);
          }

          const stanzaRect = stanza.getBoundingClientRect();
          for (const element of stanza.querySelectorAll<HTMLElement>(".home-key")) {
            const rect = element.getBoundingClientRect();
            if (rect.left < stanzaRect.left - 0.5 || rect.right > stanzaRect.right + 0.5) {
              problems.push(
                `stanza ${index} ${element.className} left=${rect.left} right=${rect.right} outside stanza ${stanzaRect.left}..${stanzaRect.right}`
              );
            }
          }

          if (stanza.scrollWidth > stanza.clientWidth + 1) {
            problems.push(`stanza ${index} scrollWidth ${stanza.scrollWidth} > clientWidth ${stanza.clientWidth}`);
          }
        });

        const posterStyle = getComputedStyle(poster);
        const paddingLeft = parseFloat(posterStyle.paddingLeft);
        const paddingRight = parseFloat(posterStyle.paddingRight);
        const contentLeft = posterRect.left + paddingLeft;
        const contentRight = posterRect.right - paddingRight;
        const innerContentWidth = contentRight - contentLeft;

        if (Math.abs(contentLeft - (window.innerWidth - contentRight)) > 1) {
          problems.push(
            `poster inner content is not centered in viewport (left ${contentLeft}, right ${contentRight})`
          );
        }
        if (innerContentWidth > 0 && (contentLeft < posterRect.left - 1 || contentRight > posterRect.right + 1)) {
          problems.push(
            `poster inner content overflows poster (content ${contentLeft}..${contentRight}, poster ${posterRect.left}..${posterRect.right})`
          );
        }
        if (innerContentWidth <= 0) {
          problems.push(`poster inner content width ${innerContentWidth} is not positive`);
        }
        if (posterRect.width > Math.min(viewportWidth, 50 * 16) + 1) {
          problems.push(
            `poster width ${posterRect.width} > constrained column ${Math.min(viewportWidth, 50 * 16)}`
          );
        }
        const maxInnerWidth = Math.min(viewportWidth, 50 * 16) - paddingLeft - paddingRight + 1;
        if (innerContentWidth > maxInnerWidth) {
          problems.push(
            `poster inner content width ${innerContentWidth} > expected max ${maxInnerWidth}`
          );
        }

        const fontSize = parseFloat(posterStyle.fontSize);
        const expectedSize = Math.min(Math.max(viewportWidth * 0.025, 1.4 * 16), 2.4 * 16);
        if (Math.abs(fontSize - expectedSize) > 0.75) {
          problems.push(
            `poster font-size ${fontSize} differs from expected ${expectedSize} by more than 0.75px`
          );
        }

        const lineHeight = parseFloat(posterStyle.lineHeight);
        if (Number.isNaN(lineHeight) || lineHeight / fontSize < 1.1) {
          problems.push(
            `poster line-height ${posterStyle.lineHeight} / font-size ${fontSize} is less than 1.1`
          );
        }

        return problems;
      },
      { viewportWidth: width, expectedStanzas: STANZA_COPY }
    );

    expect(issues, `viewport ${width}x${height}`).toEqual([]);
  }
});

test("WEB-HOME-005: renders the hybrid leather contact card with digitally embroidered external links", async ({ page, browser }) => {
  const contactNames = ["LinkedIn", "GitHub", "Mastodon", "Bluesky", "Threads", "Instagram"];
  const threadPalette = ["#b69f78", "#c7b28b", "#d8c4a1", "#e9dcc0", "#f6ebd6", "#fff9ed"];
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await waitForGlyphs(page);

  const card = page.locator(".home-poster > section#contact.home-contact-card");
  await expect(card).toHaveCount(1);
  await expect(page.locator(".home-poster > :last-child")).toHaveAttribute("id", "contact");
  await expect(card).toHaveAttribute("aria-labelledby", "home-contact-title");
  await expect(card).toBeVisible();
  await expect(card.locator("h2.home-contact-card-title")).toHaveText("Contact");
  await expect(card.locator("[data-stitch]")).toHaveCount(7);
  await expect(card.locator("a[target='_blank']")).toHaveCount(6);

  for (const [index, name] of contactNames.entries()) {
    const link = card.getByRole("link", { name: `${name} (external link)` });
    await expect(link).toHaveCount(1);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noreferrer/);
    await expect(link.locator(`.contact-icon[data-contact-icon="${name}"]`)).toHaveCount(1);
    const label = link.locator("svg.home-contact-label");
    await expect(label).toHaveCount(1);
    await expect(label).toHaveAttribute("data-contact-label", name);
    await expect(link).toContainText(name);
    const texture = await link.evaluate((element) => getComputedStyle(element).getPropertyValue("--leather-texture"));
    expect(texture, `${name} tile texture`).toContain(`/leather-tile-${index + 2}.webp`);
    const backgroundImage = await link.evaluate((element) => getComputedStyle(element).backgroundImage);
    expect(backgroundImage, `${name} tile background`).toContain(`/leather-tile-${index + 2}.webp`);
    const backgroundSize = await link.evaluate((element) => getComputedStyle(element).backgroundSize);
    expect(backgroundSize, `${name} tile background size`).toBe("cover");
  }

  const cardTexture = await card.evaluate((element) => getComputedStyle(element).getPropertyValue("--leather-texture"));
  expect(cardTexture, "card leather texture").toContain("/leather-card.webp");
  const cardBackground = await card.evaluate((element) => getComputedStyle(element).backgroundImage);
  expect(cardBackground, "card leather background").toContain("/leather-card.webp");
  await expect(page.locator('[data-contact-icon="Instagram"] [data-cord-wrap]')).toHaveCount(0);

  const tileColours = await card.locator(".home-contact-links a").evaluateAll((links) =>
    links.map((link, index) => {
      const style = getComputedStyle(link);
      return {
        index,
        backgroundColor: style.backgroundColor,
        patch: style.getPropertyValue("--patch").trim(),
        rim: style.getPropertyValue("--rim").trim(),
        texture: style.getPropertyValue("--leather-texture").trim(),
        radius: style.getPropertyValue("--tile-radius").trim(),
        tilt: style.getPropertyValue("--tile-tilt").trim(),
        transform: style.transform
      };
    })
  );
  expect(tileColours, "six contact tiles").toHaveLength(6);
  for (const tile of tileColours) {
    expect(tile.backgroundColor, `tile ${tile.index} natural tan leather`).toBe("rgb(162, 105, 63)");
    expect(tile.patch, `tile ${tile.index} tan patch token`).toBe("#a2693f");
    expect(tile.rim, `tile ${tile.index} darker rim token`).toBe("#70492a");
    expect(tile.texture, `tile ${tile.index} seeded leather texture`).toContain(`/leather-tile-${tile.index + 2}.webp`);
    expect(tile.radius, `tile ${tile.index} hand-cut corner radii`).toContain("/");
    expect(tile.tilt, `tile ${tile.index} slight tilt`).toMatch(/deg$/);
    expect(tile.transform, `tile ${tile.index} rotated transform`).not.toBe("none");
  }
  expect(new Set(tileColours.map((tile) => tile.radius)).size, "uneven hand-cut corners").toBeGreaterThan(1);
  expect(new Set(tileColours.map((tile) => tile.tilt)).size, "varied tile tilts").toBeGreaterThan(1);

  const labels = await card.locator(".home-contact-label").evaluateAll((elements) =>
    elements.map((element) => {
      const svg = element as SVGSVGElement;
      const texts = [...svg.querySelectorAll("text")];
      const underlay = texts.find((node) => getComputedStyle(node).fill === "rgb(179, 157, 119)");
      const shadowText = texts.find((node) => getComputedStyle(node).fill === "rgb(36, 22, 8)");
      const threadPaths = [...svg.querySelectorAll<SVGPathElement>(".embroidery-thread")];
      const shadowPath = svg.querySelector<SVGPathElement>(".embroidery-shadow");
      const highlightPath = svg.querySelector<SVGPathElement>(".embroidery-highlight");
      const rect = svg.getBoundingClientRect();
      const allStitches = threadPaths.map((path) => path.getAttribute("d") ?? "").join("");
      return {
        name: svg.getAttribute("data-contact-label") ?? "",
        viewBox: svg.getAttribute("viewBox") ?? "",
        text: underlay?.textContent ?? "",
        underlayFill: underlay ? getComputedStyle(underlay).fill : "",
        shadowFill: shadowText ? getComputedStyle(shadowText).fill : "",
        font: underlay ? getComputedStyle(underlay).fontFamily : "",
        weight: underlay ? getComputedStyle(underlay).fontWeight : "",
        tones: threadPaths.map((path) => (path.getAttribute("stroke") ?? "").toLowerCase()),
        widths: threadPaths.map((path) => path.getAttribute("stroke-width") ?? ""),
        stitches: (allStitches.match(/M/g) ?? []).length,
        shadow: Boolean(shadowPath),
        highlight: Boolean(highlightPath),
        hasPattern: Boolean(svg.querySelector("pattern")),
        hasClip: Boolean(svg.querySelector("clipPath")),
        width: rect.width,
        height: rect.height
      };
    })
  );
  expect(labels).toHaveLength(6);
  expect(labels.map((label) => label.name)).toEqual(contactNames);
  for (const label of labels) {
    expect(label.text, `${label.name} label text`).toBe(label.name);
    expect(label.underlayFill, `${label.name} thread underlay`).toBe("rgb(179, 157, 119)");
    expect(label.shadowFill, `${label.name} cast shadow`).toBe("rgb(36, 22, 8)");
    expect(label.font, `${label.name} display font`).toContain("Miranda Sans");
    expect(label.weight, `${label.name} display weight`).toBe("800");
    expect(label.viewBox, `${label.name} label box`).toBe("0 0 42 9.2");
    expect(label.tones.length, `${label.name} angle sheen groups`).toBeGreaterThanOrEqual(2);
    for (const tone of label.tones) {
      expect(threadPalette, `${label.name} thread tone`).toContain(tone);
    }
    expect(new Set(label.widths).size, `${label.name} one thread width`).toBe(1);
    expect(label.stitches, `${label.name} individual satin stitches`).toBeGreaterThan(80);
    expect(label.shadow, `${label.name} thread shadow layer`).toBe(true);
    expect(label.highlight, `${label.name} thread highlight layer`).toBe(true);
    expect(label.hasPattern, `${label.name} no pattern fill`).toBe(false);
    expect(label.hasClip, `${label.name} no vector mask clip`).toBe(false);
    expect(label.width, `${label.name} rendered width`).toBeGreaterThan(80);
    expect(label.height, `${label.name} rendered height`).toBeGreaterThan(18);
  }

  const icons = await card.locator(".contact-icon").evaluateAll((elements) =>
    elements.map((element) => {
      const svg = element as SVGSVGElement;
      const threadPaths = [...svg.querySelectorAll<SVGPathElement>(".embroidery-thread")];
      const rect = svg.getBoundingClientRect();
      const allStitches = threadPaths.map((path) => path.getAttribute("d") ?? "").join("");
      const tones = threadPaths.map((path) => (path.getAttribute("stroke") ?? "").toLowerCase());
      const underlay = [...svg.querySelectorAll<SVGPathElement>("path")].some((path) => {
        const style = getComputedStyle(path);
        return style.fill === "rgb(179, 157, 119)" || style.stroke === "rgb(179, 157, 119)";
      });
      return {
        name: svg.getAttribute("data-contact-icon") ?? "",
        tones,
        widths: threadPaths.map((path) => path.getAttribute("stroke-width") ?? ""),
        stitches: (allStitches.match(/M/g) ?? []).length,
        shadow: Boolean(svg.querySelector(".embroidery-shadow")),
        highlight: Boolean(svg.querySelector(".embroidery-highlight")),
        underlay,
        hasPattern: Boolean(svg.querySelector("pattern")),
        hasClip: Boolean(svg.querySelector("clipPath")),
        width: rect.width,
        height: rect.height
      };
    })
  );
  expect(icons.map((item) => item.name)).toEqual(contactNames);
  const usedTones = new Set<string>();
  for (const item of icons) {
    expect(item.tones.length, `${item.name} angle sheen groups`).toBeGreaterThanOrEqual(2);
    for (const tone of item.tones) {
      expect(threadPalette, `${item.name} thread tone`).toContain(tone);
      usedTones.add(tone);
    }
    expect(new Set(item.widths).size, `${item.name} one thread width`).toBe(1);
    expect(item.stitches, `${item.name} individual stitches`).toBeGreaterThan(80);
    expect(item.shadow, `${item.name} thread shadow layer`).toBe(true);
    expect(item.highlight, `${item.name} thread highlight layer`).toBe(true);
    expect(item.underlay, `${item.name} underlay silhouette`).toBe(true);
    expect(item.hasPattern, `${item.name} no pattern fill`).toBe(false);
    expect(item.hasClip, `${item.name} no vector mask clip`).toBe(false);
    expect(item.width, `${item.name} rendered width`).toBeGreaterThan(40);
    expect(item.height, `${item.name} rendered height`).toBeGreaterThan(40);
  }
  for (const label of labels) {
    for (const tone of label.tones) usedTones.add(tone);
  }
  expect(usedTones.size, "shared sheen palette across icons and labels").toBeGreaterThanOrEqual(4);

  await page.goto("/projects");
  await expect(page.locator("#contact")).toHaveCount(0);

  const context = await browser.newContext({ javaScriptEnabled: false });
  const plain = await context.newPage();
  try {
    await plain.goto("/");
    await expect(plain.locator("#contact.home-contact-card")).toBeVisible();
    await expect(plain.locator("#contact.home-contact-card a")).toHaveCount(6);
    await expect(plain.locator(".home-contact-label")).toHaveCount(6);
    await expect(plain.locator(".home-contact-card .embroidery-thread").first()).toBeAttached();
    for (const name of contactNames) {
      await expect(plain.locator("#contact").getByRole("link", { name: `${name} (external link)` })).toHaveCount(1);
      await expect(plain.locator(`.home-contact-label[data-contact-label="${name}"]`)).toHaveCount(1);
    }
  } finally {
    await context.close();
  }
});

test("WEB-HOME-006: applies the dark contact-card skin in dark theme and restores light on explicit Light choice", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const card = page.locator(".home-poster > section#contact.home-contact-card");
  const dark = await contactCardSnapshot(page);
  expectDarkContactStyles(dark);

  let focusedContact = false;
  for (let step = 0; step < 15; step++) {
    await page.keyboard.press("Tab");
    focusedContact = await page.evaluate(() => Boolean(document.activeElement?.closest("#contact")));
    if (focusedContact) break;
  }
  expect(focusedContact, "keyboard focus reaches a contact link").toBe(true);
  const focus = await page.evaluate(() => {
    const element = document.activeElement;
    if (!(element instanceof HTMLElement)) return null;
    const style = getComputedStyle(element);
    return {
      focusVisible: element.matches(":focus-visible"),
      outlineColor: style.outlineColor,
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth
    };
  });
  expect(focus?.focusVisible).toBe(true);
  expect(focus?.outlineStyle).not.toBe("none");
  expect(focus?.outlineColor).toBe("rgb(243, 239, 230)");
  expect(parseFloat(focus?.outlineWidth ?? "0")).toBeGreaterThan(0);

  const themeButton = page.locator("footer [data-theme-cycle]");
  await expect(themeButton).toHaveAttribute("aria-label", /Theme: Auto/);
  await themeButton.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(card).toBeVisible();
  const light = await contactCardSnapshot(page);
  expect(light.cardStyle.backgroundColor).toBe("rgb(233, 205, 160)");
  expect(light.cardStyle.sheen).not.toBe(dark.cardStyle.sheen);
  expect(light.cardStyle.sheen.endsWith(DARK_CARD_TINT)).toBe(false);
  expect(light.titleColor).toBe("rgb(86, 66, 42)");
  expect(light.linkColor).toBe("rgb(33, 29, 21)");
  expect(light.tiles).toHaveLength(6);
  for (const tile of light.tiles) {
    expect(tile.backgroundColor).toBe("rgb(162, 105, 63)");
    expect(tile.patch).toBe("#a2693f");
  }
  expect(dark.stitches.card?.thread).not.toBe(light.stitches.card?.thread);
  expect(dark.stitches.card?.stroke).not.toBe(light.stitches.card?.stroke);
  expect(dark.stitches.tile?.thread).not.toBe(light.stitches.tile?.thread);
  expect(dark.stitches.tile?.stroke).not.toBe(light.stitches.tile?.stroke);
});

test("WEB-HOME-006: applies the dark contact-card skin without JavaScript in a dark system theme", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, colorScheme: "dark" });
  const plain = await context.newPage();
  try {
    await plain.setViewportSize({ width: 390, height: 844 });
    await plain.goto("/");
    expect(await plain.locator("html").getAttribute("data-theme")).toBeNull();
    expect(await plain.locator("html").getAttribute("data-theme-preference")).toBeNull();
    const dark = await contactCardSnapshot(plain);
    expectDarkContactStyles(dark);
  } finally {
    await context.close();
  }
});
