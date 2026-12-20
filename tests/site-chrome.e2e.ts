import { expect, test } from "@playwright/test";

test("WEB-FRAME-002: shows Home, Projects, Posts and Places tabs on every page and marks the current tab", async ({ page }) => {
  const cases: [string, string | null][] = [
    ["/", "Home"],
    ["/projects", "Projects"],
    ["/projects/tab-shelf", "Projects"],
    ["/posts", "Posts"],
    ["/posts/one-year-of-tab-shelf", "Posts"],
    ["/places", "Places"],
    ["/tags/react", null],
    ["/does-not-exist", null]
  ];

  for (const [path, expectedActiveTab] of cases) {
    const response = await page.goto(path);
    if (path === "/does-not-exist") {
      expect(response?.status()).toBe(404);
    }

    const nav = page.getByRole("navigation", { name: "Primary" });
    const links: [string, string][] = [
      ["Home", "/"],
      ["Projects", "/projects"],
      ["Posts", "/posts"],
      ["Places", "/places"]
    ];

    for (const [name, href] of links) {
      const link = nav.getByRole("link", { name, exact: true });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", href);
    }

    const active = nav.locator('[aria-current="page"]');
    if (expectedActiveTab) {
      await expect(active).toHaveCount(1);
      await expect(active).toHaveText(expectedActiveTab);
    } else {
      await expect(active).toHaveCount(0);
    }

    await expect(nav.locator("a")).toHaveCount(4);
    await expect(nav.locator("a"), "nav tab order and text").toHaveText([
      "Home",
      "Projects",
      "Posts",
      "Places"
    ]);
    await expect(nav.locator("button")).toHaveCount(0);
    await expect(page.locator("header.menubar button")).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Contact", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Back", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Feed", exact: true })).toHaveCount(0);
    await expect(page.locator("header.menubar")).toBeVisible();
  }
});

test("WEB-FRAME-002: anchors the menubar to the top only on /places", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });

  await page.goto("/posts");
  const normalBefore = await page.locator("header.menubar").evaluate((header) => {
    const rect = header.getBoundingClientRect();
    window.scrollTo(0, document.documentElement.scrollHeight);
    return {
      top: rect.top,
      stickyClass: header.classList.contains("menubar--sticky")
    };
  });
  expect(normalBefore.stickyClass, "non-places menubar is not sticky").toBe(false);
  const normalAfter = await page.locator("header.menubar").evaluate((header) => {
    const rect = header.getBoundingClientRect();
    return { top: rect.top, scrollY: window.scrollY };
  });
  expect(normalAfter.scrollY, "non-places page scrolls").toBeGreaterThan(0);
  expect(normalAfter.top, "non-places menubar scrolls away").toBeLessThan(0);

  await page.goto("/places");
  await expect(page.locator('[data-places-ready="true"]')).toHaveCount(1);
  const stickyBefore = await page.locator("header.menubar").evaluate((header) => {
    const rect = header.getBoundingClientRect();
    window.scrollTo(0, document.documentElement.scrollHeight);
    return {
      top: rect.top,
      stickyClass: header.classList.contains("menubar--sticky")
    };
  });
  expect(stickyBefore.stickyClass, "/places menubar is sticky").toBe(true);
  const stickyAfter = await page.locator("header.menubar").evaluate((header) => {
    const rect = header.getBoundingClientRect();
    return { top: rect.top, scrollY: window.scrollY };
  });
  expect(stickyAfter.scrollY, "/places desktop page can scroll to footer").toBeGreaterThan(0);
  expect(
    Math.abs(stickyAfter.top),
    "/places menubar stays at the top after scrolling"
  ).toBeLessThanOrEqual(1);
});

test("WEB-FRAME-003: shows legal text, RSS and a single theme control in the footer without contact links", async ({ page }) => {
  const year = new Date().getFullYear();
  const paths = [
    "/",
    "/projects",
    "/projects/tab-shelf",
    "/posts",
    "/posts/tab-shelf",
    "/places",
    "/tags/react",
    "/does-not-exist"
  ];

  await page.setViewportSize({ width: 390, height: 844 });

  for (const path of paths) {
    const response = await page.goto(path);
    if (path === "/does-not-exist") {
      expect(response?.status()).toBe(404);
    }

    const footer = page.locator("footer.site-footer");
    if (path === "/places") {
      await expect(page.locator("html")).toHaveAttribute("data-places-sheet", "active");
      await expect(footer, "/places mobile footer is hidden while the sheet is active").toHaveCount(1);
      await expect(footer).toBeHidden();
      continue;
    }
    await expect(footer).toBeVisible();
    await expect(footer.locator("#contact")).toHaveCount(0);
    await expect(footer.locator('a[target="_blank"]')).toHaveCount(0);
    if (path !== "/") {
      await expect(page.locator("#contact")).toHaveCount(0);
    }

    await expect(footer.locator('a[href="/rss.xml"]')).toBeVisible();
    await expect(footer.locator("[data-theme-cycle]")).toHaveCount(1);
    await expect(footer.locator("[data-shape-shuffle]")).toHaveCount(0);

    const controlHeights = await footer.locator("a, button").evaluateAll((elements) =>
      elements.map((element) => element.getBoundingClientRect().height)
    );
    expect(controlHeights.length).toBeGreaterThan(0);
    for (const height of controlHeights) {
      expect(height, `${path} footer tap target height`).toBeGreaterThanOrEqual(24);
    }

    const text = await footer.innerText();
    expect(text).toContain("©");
    expect(text).toContain(String(year));
    expect(text).toContain("Clarence Siew");
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/places");
  await expect(page.locator("footer.site-footer"), "/places desktop footer stays visible").toBeVisible();
});

test("WEB-FRAME-004: cycles theme preferences from the footer and persists the choice", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/projects");

  await expect(page.locator("footer [data-theme-cycle] [data-theme-label]")).toBeVisible();

  const button = page.locator("footer [data-theme-cycle]");
  const html = page.locator("html");

  await expect(button).toHaveAttribute("aria-label", /Theme: Auto/);

  await button.click();
  await expect(button).toHaveAttribute("aria-label", /Theme: Light/);
  await expect(button.locator("[data-theme-label]")).toHaveText("Light");
  await expect(html).toHaveAttribute("data-theme-preference", "light");
  await expect(html).toHaveAttribute("data-theme", "light");
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("light");

  await button.click();
  await expect(button).toHaveAttribute("aria-label", /Theme: Dark/);
  await expect(button.locator("[data-theme-label]")).toHaveText("Dark");
  await expect(html).toHaveAttribute("data-theme-preference", "dark");
  await expect(html).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("dark");

  await button.click();
  await expect(button).toHaveAttribute("aria-label", /Theme: Auto/);
  await expect(button.locator("[data-theme-label]")).toHaveText("Auto");
  await expect(html).toHaveAttribute("data-theme-preference", "auto");
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("auto");

  await button.click();
  await expect(button).toHaveAttribute("aria-label", /Theme: Light/);
  await expect(button.locator("[data-theme-label]")).toHaveText("Light");

  await page.reload();
  await expect(page.locator("footer [data-theme-cycle]")).toHaveAttribute("aria-label", /Theme: Light/);
  await expect(page.locator("footer [data-theme-cycle] [data-theme-label]")).toHaveText("Light");
  await expect(page.locator("html")).toHaveAttribute("data-theme-preference", "light");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("WEB-FRAME-007: gives menubar tabs, content links and footer controls a visible focus outline, disables motion and keeps narrow pages free of horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/projects");

  const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(noOverflow).toBe(true);

  await page.keyboard.press("Tab");
  const firstFocus = await page.evaluate(() => {
    const element = document.activeElement;
    if (!(element instanceof HTMLElement)) return null;
    const style = getComputedStyle(element);
    return {
      isTab: element.classList.contains("menubar-tab"),
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth
    };
  });

  expect(firstFocus).not.toBeNull();
  expect(firstFocus?.isTab).toBe(true);
  expect(firstFocus?.outlineStyle).not.toBe("none");
  expect(parseFloat(firstFocus?.outlineWidth ?? "0")).toBeGreaterThan(0);

  const contentLink = page.locator("main a").first();
  await expect(contentLink).toBeVisible();
  await contentLink.focus();
  const contentFocus = await contentLink.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      focusVisible: element.matches(":focus-visible"),
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth
    };
  });

  expect(contentFocus.focusVisible).toBe(true);
  expect(contentFocus.outlineStyle).not.toBe("none");
  expect(parseFloat(contentFocus.outlineWidth)).toBeGreaterThan(0);

  const themeButton = page.locator("footer [data-theme-cycle]");
  await themeButton.focus();
  const themeFocus = await themeButton.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      focusVisible: element.matches(":focus-visible"),
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth
    };
  });

  expect(themeFocus.focusVisible).toBe(true);
  expect(themeFocus?.outlineStyle).not.toBe("none");
  expect(parseFloat(themeFocus?.outlineWidth ?? "0")).toBeGreaterThan(0);

  for (const viewport of [
    { width: 320, height: 568 },
    { width: 390, height: 844 }
  ]) {
    await page.setViewportSize(viewport);
    for (const path of ["/", "/projects", "/posts", "/posts/one-year-of-tab-shelf", "/places", "/tags/react"]) {
      await page.goto(path);
      const noOverflowAtNarrowWidth = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
      expect(noOverflowAtNarrowWidth, `${path} at ${viewport.width}px`).toBe(true);
    }
  }

  await page.emulateMedia({ reducedMotion: "reduce" });
  const motion = await page.evaluate(() => {
    const tab = document.querySelector(".menubar-tab");
    if (!(tab instanceof HTMLElement)) return null;
    const style = getComputedStyle(tab);
    return {
      transitionDuration: style.transitionDuration,
      animationDuration: style.animationDuration
    };
  });

  expect(motion).not.toBeNull();
  expect(motion?.transitionDuration).toBe("0s");
  expect(motion?.animationDuration).toBe("0s");
});

test("WEB-FRAME-008: colours tabs and the active band from MenuBar SVG geometry with a no-JS fallback", async ({ page, browser }) => {
  await page.setViewportSize({ width: 1440, height: 900 });

  const readMenubar = (target: typeof page) =>
    target.evaluate(() => {
      const header = document.querySelector<HTMLElement>("header.menubar");
      const sheet = document.querySelector<SVGSVGElement>(".menubar-sheet");
      if (!header || !sheet) return null;
      const headerRect = header.getBoundingClientRect();
      const sheetRect = sheet.getBoundingClientRect();
      const tabs = [...document.querySelectorAll<HTMLElement>(".menubar-tab")].map((tab) => {
        const rect = tab.getBoundingClientRect();
        const style = getComputedStyle(tab);
        return {
          key: tab.dataset.tabKey ?? "",
          text: tab.textContent?.trim() ?? "",
          active: tab.getAttribute("aria-current") === "page",
          colour: tab.style.getPropertyValue("--tab-colour").trim(),
          backgroundColor: style.backgroundColor,
          color: style.color,
          paddingTop: style.paddingTop,
          paddingBottom: style.paddingBottom,
          paddingLeft: style.paddingLeft,
          borderTopLeftRadius: style.borderTopLeftRadius,
          borderTopRightRadius: style.borderTopRightRadius,
          rect: {
            top: rect.top,
            bottom: rect.bottom,
            left: rect.left,
            right: rect.right,
            width: rect.width,
            height: rect.height
          }
        };
      });
      const band = document.querySelector<HTMLElement>(".menubar-band");
      const bandRect = band?.getBoundingClientRect();
      const tabsElement = document.querySelector<HTMLElement>(".menubar-tabs");
      const tabsStyle = tabsElement ? getComputedStyle(tabsElement) : null;
      let gap = 0;
      if (tabsStyle) {
        for (const value of [tabsStyle.columnGap, tabsStyle.gap]) {
          const parsed = parseFloat(value);
          if (!Number.isNaN(parsed)) {
            gap = parsed;
            break;
          }
        }
      }
      const patternImage = sheet.querySelector("#felt-fibres image");
      const activeDye = sheet.querySelector<SVGPathElement>("[data-dye-active]");
      const inactiveDyes = [...sheet.querySelectorAll<SVGPathElement>("[data-dye-inactive]")].map((element) => ({
        key: element.getAttribute("data-dye-inactive") ?? "",
        fill: element.style.fill,
        d: element.getAttribute("d") ?? ""
      }));
      const activeStitches = [
        ...sheet.querySelectorAll<SVGPathElement>(
          "[data-sheet-stitch-active], [data-sheet-stitch-active-shadow], [data-sheet-stitch-active-highlight]"
        )
      ];
      const inactiveStitches = [...sheet.querySelectorAll<SVGPathElement>("[data-sheet-stitch-tab]")];
      const main = document.querySelector<HTMLElement>("main");
      const mainRect = main?.getBoundingClientRect();
      return {
        pageColour: header.style.getPropertyValue("--page-colour").trim(),
        cssMenubarHeight: getComputedStyle(document.documentElement)
          .getPropertyValue("--menubar-height")
          .trim(),
        headerRect: {
          top: headerRect.top,
          bottom: headerRect.bottom,
          left: headerRect.left,
          right: headerRect.right,
          width: headerRect.width,
          height: headerRect.height
        },
        sheetRect: {
          top: sheetRect.top,
          bottom: sheetRect.bottom,
          left: sheetRect.left,
          right: sheetRect.right,
          width: sheetRect.width,
          height: sheetRect.height
        },
        sheetReady: sheet.dataset.ready === "true",
        sheetDisplay: getComputedStyle(sheet).display,
        sheetVisibility: getComputedStyle(sheet).visibility,
        sheetViewBox: sheet.getAttribute("viewBox") ?? "",
        patternHref: patternImage?.getAttribute("href") ?? "",
        activeDye: activeDye ? { d: activeDye.getAttribute("d") ?? "", style: activeDye.getAttribute("style") ?? "" } : null,
        inactiveDyes,
        activeStitchCount: activeStitches.length,
        activeStitchD: activeStitches[0]?.getAttribute("d") ?? "",
        inactiveStitchCount: inactiveStitches.length,
        tabs,
        gap,
        band: bandRect && band
          ? {
              top: bandRect.top,
              bottom: bandRect.bottom,
              left: bandRect.left,
              right: bandRect.right,
              width: bandRect.width,
              height: bandRect.height,
              backgroundColor: getComputedStyle(band).backgroundColor
            }
          : null,
        bodyBackground: getComputedStyle(document.body).backgroundColor,
        mainBackground: main ? getComputedStyle(main).backgroundColor : "",
        mainTop: mainRect?.top ?? null
      };
    });

  const expectComputed = (menubar: Awaited<ReturnType<typeof readMenubar>>, label: string) => {
    expect(menubar, `${label} menubar exists`).not.toBeNull();
    if (!menubar) return;
    expect(menubar.sheetReady, `${label} SVG geometry built`).toBe(true);
    expect(menubar.sheetDisplay, `${label} sheet displayed`).not.toBe("none");
    expect(menubar.sheetVisibility, `${label} sheet visible`).toBe("visible");
    expect(menubar.patternHref, `${label} felt pattern href`).toBe("/felt-fibres.svg");
    expect(Math.abs(menubar.sheetRect.width - menubar.headerRect.width), `${label} sheet width`).toBeLessThanOrEqual(1);
    expect(Math.abs(menubar.sheetRect.height - menubar.headerRect.height), `${label} sheet height`).toBeLessThanOrEqual(1);
    const menubarHeight = Number.parseFloat(menubar.cssMenubarHeight);
    expect(menubar.cssMenubarHeight, `${label} --menubar-height is set`).not.toBe("");
    expect(Number.isFinite(menubarHeight), `${label} --menubar-height is numeric`).toBe(true);
    expect(Math.abs(menubarHeight - menubar.headerRect.height), `${label} --menubar-height matches header height`).toBeLessThanOrEqual(1);
    const viewBox = menubar.sheetViewBox.split(/\s+/).map(Number);
    expect(viewBox[2], `${label} viewBox width follows header`).toBeCloseTo(menubar.headerRect.width, 0);
    expect(viewBox[3], `${label} viewBox height follows header`).toBeCloseTo(menubar.headerRect.height, 0);
    const active = menubar.tabs.find((tab) => tab.active);
    expect(menubar.tabs, `${label} tab count`).toHaveLength(4);
    const reference = active ?? menubar.tabs[0];
    expect(reference, `${label} reference tab`).toBeDefined();
    if (!reference) return;
    expect(menubar.activeStitchCount, `${label} active stitch paths`).toBe(3);
    expect(menubar.activeStitchD.length, `${label} active stitch path data`).toBeGreaterThan(20);
    expect(menubar.inactiveStitchCount, `${label} inactive stitch paths`).toBe(active ? 9 : 12);
    if (active) {
      expect(menubar.activeDye?.style, `${label} active dye uses page colour`).toContain("var(--page-colour)");
      expect(menubar.activeDye?.d.length ?? 0, `${label} active dye path`).toBeGreaterThan(20);
    } else {
      expect(menubar.activeDye, `${label} has no active dye`).toBeNull();
    }
    expect(menubar.inactiveDyes).toHaveLength(active ? 3 : 4);
    for (const dye of menubar.inactiveDyes) {
      expect(dye.d.length, `${label} ${dye.key} dye path`).toBeGreaterThan(20);
      expect(dye.fill, `${label} ${dye.key} dye fill`).toMatch(/^rgb\(\d+, \d+, \d+\)$/);
    }
    for (const tab of menubar.tabs) {
      expect(Math.abs(reference.rect.height - tab.rect.height), `${label} equal tab heights`).toBeLessThanOrEqual(1);
      expect(reference.paddingTop, `${label} equal tab padding top`).toBe(tab.paddingTop);
      expect(reference.paddingBottom, `${label} equal tab padding bottom`).toBe(tab.paddingBottom);
      expect(tab.color, `${label} tab text colour`).toBe("rgb(17, 17, 17)");
      expect(tab.backgroundColor, `${label} JS tab background transparent`).toBe("rgba(0, 0, 0, 0)");
      expect(parseFloat(tab.borderTopLeftRadius), `${label} tab top-left radius`).toBeGreaterThanOrEqual(16);
      expect(parseFloat(tab.borderTopRightRadius), `${label} tab top-right radius`).toBeGreaterThanOrEqual(16);
    }
    expect(menubar.gap, `${label} compact tab gap`).toBeLessThanOrEqual(21);
    if (menubar.band && menubar.mainTop !== null) {
      expect(menubar.mainTop, `${label} main starts below band`).toBeGreaterThanOrEqual(menubar.band.bottom - 1);
    }
  };

  await page.goto("/projects");
  const projects = await readMenubar(page);
  expectComputed(projects, "/projects");
  expect(projects?.pageColour).toBe("#f06a2c");
  expect(projects?.tabs.find((tab) => tab.active)?.text).toBe("Projects");
  for (const tab of projects?.tabs ?? []) {
    expect(parseFloat(tab.paddingLeft), `/projects ${tab.key} horizontal padding`).toBeGreaterThanOrEqual(23);
  }
  expect(projects?.inactiveDyes.map((dye) => [dye.key, dye.fill]).sort()).toEqual([
    ["home", "rgb(244, 210, 60)"],
    ["places", "rgb(156, 130, 224)"],
    ["posts", "rgb(67, 198, 172)"]
  ]);
  expect(projects?.band?.width, "band is full bleed").toBe(1440);
  expect(projects?.band?.left, "band starts at left edge").toBe(0);
  expect(projects?.bodyBackground).toBe("rgb(255, 255, 255)");
  expect(projects?.mainBackground).toBe("rgb(255, 255, 255)");

  await page.goto("/posts");
  const posts = await readMenubar(page);
  expectComputed(posts, "/posts");
  expect(posts?.pageColour).toBe("#43c6ac");
  expect(posts?.tabs.find((tab) => tab.active)?.text).toBe("Posts");

  await page.goto("/");
  const home = await readMenubar(page);
  expectComputed(home, "/");
  expect(home?.pageColour).toBe("#f4d23c");

  await page.goto("/places");
  const places = await readMenubar(page);
  expectComputed(places, "/places");
  expect(places?.pageColour).toBe("#9c82e0");
  expect(places?.tabs.find((tab) => tab.active)?.text).toBe("Places");
  for (const tab of places?.tabs ?? []) {
    expect(parseFloat(tab.paddingLeft), `/places ${tab.key} horizontal padding`).toBeGreaterThanOrEqual(23);
  }

  await page.goto("/tags/react");
  const tags = await readMenubar(page);
  expectComputed(tags, "/tags/react");
  expect(tags?.pageColour).toBe("#6dbe4e");
  expect(tags?.tabs.some((tab) => tab.active), "no active tab on tags").toBe(false);
  expect(tags?.activeDye, "no active dye on tags").toBeNull();

  await page.goto("/does-not-exist");
  const notFound = await readMenubar(page);
  expectComputed(notFound, "/does-not-exist");
  expect(notFound?.pageColour).toBe("#3ba6dd");
  expect(notFound?.tabs.some((tab) => tab.active), "no active tab on 404").toBe(false);

  await page.goto("/projects");
  const button = page.locator("footer [data-theme-cycle]");
  await expect(button).toHaveAttribute("aria-label", /Theme: Auto/);
  await button.click();
  await button.click();
  await expect(button).toHaveAttribute("aria-label", /Theme: Dark/);
  const dark = await readMenubar(page);
  expectComputed(dark, "dark /projects");
  expect(dark?.tabs.find((tab) => tab.active)?.color).toBe("rgb(17, 17, 17)");
  expect(dark?.pageColour).toBe("#f06a2c");
  expect(dark?.bodyBackground).toBe("rgb(17, 17, 17)");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const mobile = await readMenubar(page);
  expectComputed(mobile, "mobile /");
  expect(mobile?.gap, "menubar gap at 390px").toBeLessThanOrEqual(14);
  const narrow = await page.evaluate(() => {
    const tabs = document.querySelector(".menubar-tabs");
    const active = document.querySelector<HTMLElement>(".menubar-tab[aria-current='page']");
    if (!tabs || !active) return null;
    return {
      tabsScrollWidth: tabs.scrollWidth,
      tabsClientWidth: tabs.clientWidth,
      activeLeft: active.getBoundingClientRect().left,
      activeRight: active.getBoundingClientRect().right,
      activePaddingLeft: parseFloat(getComputedStyle(active).paddingLeft),
      viewportWidth: window.innerWidth,
      documentScrollWidth: document.documentElement.scrollWidth
    };
  });
  expect(narrow).not.toBeNull();
  expect(narrow?.tabsScrollWidth ?? Infinity).toBeLessThanOrEqual(narrow?.tabsClientWidth ?? 0);
  expect(narrow?.activeLeft ?? -Infinity).toBeGreaterThanOrEqual(0);
  expect(narrow?.activeRight ?? Infinity).toBeLessThanOrEqual(narrow?.viewportWidth ?? 0);
  expect(narrow?.activePaddingLeft ?? 0, "active tab left padding at 390px").toBeGreaterThanOrEqual(15);
  expect(narrow?.documentScrollWidth ?? Infinity).toBeLessThanOrEqual(narrow?.viewportWidth ?? 0);

  await page.setViewportSize({ width: 1200, height: 900 });
  await expect
    .poll(() =>
      page.evaluate(() => {
        const header = document.querySelector<HTMLElement>("header.menubar");
        const sheet = document.querySelector<SVGSVGElement>(".menubar-sheet");
        if (!header || !sheet) return null;
        const width = parseFloat(sheet.getAttribute("viewBox")?.split(/\s+/)[2] ?? "0");
        return Math.abs(width - header.getBoundingClientRect().width);
      })
    )
    .toBeLessThanOrEqual(1);

  const resizedHeights = await page.evaluate(() => {
    const header = document.querySelector<HTMLElement>("header.menubar");
    if (!header) return null;
    return {
      cssHeight: Number.parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue("--menubar-height")
      ),
      headerHeight: header.getBoundingClientRect().height
    };
  });
  expect(resizedHeights, "resize height snapshot").not.toBeNull();
  expect(Number.isFinite(resizedHeights?.cssHeight), "--menubar-height is numeric").toBe(true);
  expect(
    Math.abs((resizedHeights?.cssHeight ?? NaN) - (resizedHeights?.headerHeight ?? NaN)),
    "--menubar-height updates after resize"
  ).toBeLessThanOrEqual(1);

  await page.setViewportSize({ width: 320, height: 568 });
  for (const path of ["/", "/projects", "/posts", "/places"]) {
    await page.goto(path);
    const narrowTabs = await page.evaluate(() => {
      const tabs = document.querySelector(".menubar-tabs");
      if (!tabs) return null;
      return { scrollWidth: tabs.scrollWidth, clientWidth: tabs.clientWidth };
    });
    expect(narrowTabs, `${path} at 320px`).not.toBeNull();
    expect(narrowTabs?.scrollWidth ?? Infinity, `${path} at 320px`).toBeLessThanOrEqual(narrowTabs?.clientWidth ?? 0);
  }

  const context = await browser.newContext({ javaScriptEnabled: false });
  const plain = await context.newPage();
  try {
    await plain.setViewportSize({ width: 390, height: 844 });
    await plain.goto("/projects");
    const fallback = await plain.evaluate(() => {
      const header = document.querySelector<HTMLElement>("header.menubar");
      const sheet = document.querySelector<SVGSVGElement>(".menubar-sheet");
      const band = document.querySelector<HTMLElement>(".menubar-band");
      const active = document.querySelector<HTMLElement>('.menubar-tab[aria-current="page"]');
      const home = document.querySelector<HTMLElement>('.menubar-tab[data-tab-key="home"]');
      const posts = document.querySelector<HTMLElement>('.menubar-tab[data-tab-key="posts"]');
      if (!header || !sheet || !band || !active || !home || !posts) return null;
      return {
        sheetVisibility: getComputedStyle(sheet).visibility,
        activeBackground: getComputedStyle(active).backgroundColor,
        homeBackground: getComputedStyle(home).backgroundColor,
        postsBackground: getComputedStyle(posts).backgroundColor,
        bandBackground: getComputedStyle(band).backgroundColor,
        activeText: active.textContent?.trim() ?? ""
      };
    });
    expect(fallback).not.toBeNull();
    expect(fallback?.sheetVisibility).toBe("hidden");
    expect(fallback?.activeBackground).toBe("rgb(240, 106, 44)");
    expect(fallback?.homeBackground).toBe("rgb(244, 210, 60)");
    expect(fallback?.postsBackground).toBe("rgb(67, 198, 172)");
    expect(fallback?.bandBackground).toBe("rgb(240, 106, 44)");
    expect(fallback?.activeText).toBe("Projects");
  } finally {
    await context.close();
  }
});

test("WEB-FRAME-010: centers content and aligns menubar tabs within the constrained column", async ({ page }) => {
  type ContentKind = "home" | "article" | "page";
  type Box = { left: number; right: number; width: number; top: number; bottom: number };
  type Geometry = {
    innerWidth: number;
    scrollWidth: number;
    main: Box | null;
    tabs: Box | null;
    band: Box | null;
    footer: Box | null;
    footerInnerLeft: number | null;
    footerInnerRight: number | null;
    firstTab: Box | null;
    contentLeft: number | null;
    homePosterInnerLeft: number | null;
  };

  const measure = (target: typeof page, kind: ContentKind): Promise<Geometry> =>
    target.evaluate((contentKind: ContentKind) => {
      const readBox = (selector: string) => {
        const element = document.querySelector<HTMLElement>(selector);
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        return {
          left: rect.left,
          right: rect.right,
          width: rect.width,
          top: rect.top,
          bottom: rect.bottom
        };
      };

      const poster = document.querySelector<HTMLElement>(".home-poster");
      let homePosterInnerLeft: number | null = null;
      if (poster) {
        homePosterInnerLeft =
          poster.getBoundingClientRect().left + Number.parseFloat(getComputedStyle(poster).paddingLeft);
      }

      const contentLeft =
        contentKind === "home"
          ? homePosterInnerLeft
          : contentKind === "article"
            ? readBox(".article-header")?.left ?? null
            : readBox(".page-title")?.left ?? null;

      const footerElement = document.querySelector<HTMLElement>(".site-footer");
      let footerInnerLeft: number | null = null;
      let footerInnerRight: number | null = null;
      if (footerElement) {
        const footerRect = footerElement.getBoundingClientRect();
        const footerStyle = getComputedStyle(footerElement);
        footerInnerLeft = footerRect.left + Number.parseFloat(footerStyle.paddingLeft);
        footerInnerRight = footerRect.right - Number.parseFloat(footerStyle.paddingRight);
      }

      return {
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        main: readBox("main"),
        tabs: readBox(".menubar-tabs"),
        band: readBox(".menubar-band"),
        footer: readBox(".site-footer"),
        footerInnerLeft,
        footerInnerRight,
        firstTab: readBox(".menubar-tab"),
        contentLeft,
        homePosterInnerLeft
      };
    }, kind);

  const expectNear = (
    actual: number | null | undefined,
    expected: number,
    tolerance: number,
    message: string
  ) => {
    expect(typeof actual, `${message}: value exists`).toBe("number");
    expect(Math.abs((actual as number) - expected), `${message}: got ${String(actual)}`).toBeLessThanOrEqual(
      tolerance
    );
  };

  const expectBox = (box: Box | null, expected: { width: number; left: number }, innerWidth: number, message: string) => {
    expect(box, `${message}: box exists`).not.toBeNull();
    expectNear(box?.width, expected.width, 1, `${message}: width`);
    expectNear(box?.left, expected.left, 1, `${message}: left`);
    expect(Math.abs((box?.left ?? NaN) - (innerWidth - (box?.right ?? NaN))), `${message}: centered`).toBeLessThanOrEqual(1);
  };

  await page.setViewportSize({ width: 1440, height: 900 });
  const desktopCases: [string, ContentKind][] = [
    ["/", "home"],
    ["/projects", "page"],
    ["/posts", "page"],
    ["/projects/biscuitwm", "article"],
    ["/posts/one-year-of-tab-shelf", "article"],
    ["/tags/react", "page"]
  ];

  for (const [path, kind] of desktopCases) {
    await page.goto(path);
    const geometry = await measure(page, kind);

    expectBox(geometry.main, { width: 800, left: 320 }, geometry.innerWidth, `${path} main`);
    expectBox(geometry.tabs, { width: 800, left: 320 }, geometry.innerWidth, `${path} menubar-tabs`);
    expectBox(geometry.footer, { width: 800, left: 320 }, geometry.innerWidth, `${path} footer`);
    expectNear(geometry.band?.width, 1440, 1, `${path} band width`);
    expectNear(geometry.band?.left, 0, 1, `${path} band left`);
    expectNear(geometry.contentLeft, 352, 1, `${path} content left`);
    expectNear(geometry.firstTab?.left, 352, 1, `${path} first tab body left`);
    expectNear(geometry.firstTab?.left, geometry.contentLeft, 1, `${path} first tab aligns with content left`);
    expectNear(geometry.footerInnerLeft, 352, 1, `${path} footer inner content left`);
    expectNear(
      geometry.footerInnerLeft,
      geometry.contentLeft,
      1,
      `${path} footer inner content aligns with content left`
    );
    expectNear(geometry.footerInnerRight, 1088, 1, `${path} footer inner content right`);
  }

  await page.goto("/places");
  const places = await measure(page, "page");
  expectBox(places.main, { width: 1440, left: 0 }, places.innerWidth, "/places main");
  expectBox(places.tabs, { width: 800, left: 320 }, places.innerWidth, "/places menubar-tabs");
  expectBox(places.footer, { width: 800, left: 320 }, places.innerWidth, "/places footer");
  expectNear(places.band?.width, 1440, 1, "/places band width");
  expectNear(places.band?.left, 0, 1, "/places band left");
  expect(places.scrollWidth, "/places no horizontal overflow").toBeLessThanOrEqual(places.innerWidth);

  await page.setViewportSize({ width: 1920, height: 1080 });
  const wideCases: [string, ContentKind][] = [
    ["/", "home"],
    ["/projects", "page"]
  ];

  for (const [path, kind] of wideCases) {
    await page.goto(path);
    const wide = await measure(page, kind);
    expectBox(wide.main, { width: 800, left: 560 }, wide.innerWidth, `${path} at 1920 main`);
    expectBox(wide.tabs, { width: 800, left: 560 }, wide.innerWidth, `${path} at 1920 menubar-tabs`);
    expectBox(wide.footer, { width: 800, left: 560 }, wide.innerWidth, `${path} at 1920 footer`);
    expectNear(wide.contentLeft, 592, 1, `${path} at 1920 content left`);
    expectNear(wide.firstTab?.left, 592, 1, `${path} at 1920 first tab left`);
    expectNear(wide.footerInnerLeft, 592, 1, `${path} at 1920 footer inner content left`);
    expectNear(wide.band?.width, 1920, 1, `${path} at 1920 band width`);
    expectNear(wide.band?.left, 0, 1, `${path} at 1920 band left`);
    expect(wide.scrollWidth, `${path} at 1920 no horizontal overflow`).toBeLessThanOrEqual(wide.innerWidth);
    if (kind === "home") {
      expectNear(wide.homePosterInnerLeft, 592, 1, `${path} at 1920 home poster inner text left`);
    }
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/posts");
  const mobile = await measure(page, "page");
  expect(mobile.main, "mobile main exists").not.toBeNull();
  expectNear(mobile.main?.left, 0, 1, "mobile main left");
  expectNear(mobile.main?.width, 390, 1, "mobile main width");
  expectNear(mobile.contentLeft, 16, 1, "mobile content left");
  expectNear(mobile.firstTab?.left, 16, 1, "mobile first tab body left");
  expectNear(mobile.band?.width, 390, 1, "mobile band width");
  await expect(mobile.band?.left, 0, 1, "mobile band left");
  expect(mobile.scrollWidth, "mobile no horizontal overflow").toBeLessThanOrEqual(mobile.innerWidth);
});

test("WEB-FRAME-012: links the 256px profile photo as the site favicon, updates metadata and removes the old profile photo", async ({ page }) => {
  for (const path of ["/", "/projects", "/posts/one-year-of-tab-shelf", "/places"]) {
    await page.goto(path);
    const icon = page.locator('link[rel="icon"]');
    await expect(icon, `${path} favicon count`).toHaveCount(1);
    await expect(icon, `${path} favicon type`).toHaveAttribute("type", "image/jpeg");
    await expect(icon, `${path} favicon sizes`).toHaveAttribute("sizes", "256x256");
    await expect(icon, `${path} favicon href`).toHaveAttribute("href", "/profile-256.jpg");
  }

  await page.goto("/");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /\/profile-512\.jpg$/);
  const structuredData = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(structuredData.join(" "), "structured data uses the 512px profile photo").toContain(
    "/profile-512.jpg"
  );
  expect(structuredData.join(" "), "structured data drops the old profile photo").not.toContain(
    "/profile.jpg"
  );

  const faviconResponse = await page.request.get(new URL("/profile-256.jpg", page.url()).toString());
  expect(faviconResponse.ok(), "profile-256.jpg serves").toBe(true);
  expect(faviconResponse.headers()["content-type"], "profile-256.jpg content type").toContain("image/jpeg");

  const profileResponse = await page.request.get(new URL("/profile-512.jpg", page.url()).toString());
  expect(profileResponse.ok(), "profile-512.jpg serves").toBe(true);
  expect(profileResponse.headers()["content-type"], "profile-512.jpg content type").toContain("image/jpeg");

  const oldResponse = await page.request.get(new URL("/profile.jpg", page.url()).toString());
  expect(oldResponse.status(), "old profile.jpg is not served").toBe(404);

  const naturalSizes = await page.evaluate(async () => {
    const read = async (src: string) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    };
    return {
      favicon: await read("/profile-256.jpg"),
      profile: await read("/profile-512.jpg")
    };
  });
  expect(naturalSizes.favicon, "profile-256.jpg pixel dimensions").toEqual({ width: 256, height: 256 });
  expect(naturalSizes.profile, "profile-512.jpg pixel dimensions").toEqual({ width: 512, height: 512 });
});

test("WEB-FRAME-013: shows the taped profile card on the navbar on every desktop page and only on the home page on narrow viewports", async ({ page }) => {
  const paths = [
    "/",
    "/projects",
    "/projects/tab-shelf",
    "/posts",
    "/posts/one-year-of-tab-shelf",
    "/tags/react",
    "/does-not-exist"
  ];

  const readGeometry = () =>
    page.evaluate(() => {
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
      const card = document.querySelector<HTMLElement>("[data-profile-card]");
      const main = document.querySelector<HTMLElement>("main");
      const tape = document.querySelector<HTMLElement>(".profile-tape");
      return {
        viewportWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        header: box("header.menubar"),
        main: box("main"),
        firstStanza: box(".home-stanza"),
        card: box("[data-profile-card]"),
        photo: box(".profile-photo"),
        tape: box(".profile-tape"),
        cardDisplay: card ? getComputedStyle(card).display : "",
        cardPosition: card ? getComputedStyle(card).position : "",
        mainPosition: main ? getComputedStyle(main).position : "",
        tapeBackground: tape ? getComputedStyle(tape).backgroundImage : ""
      };
    });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const card = page.locator("[data-profile-card]");
  await expect(card, "home renders one profile card").toHaveCount(1);
  await expect(card, "profile card sits between the menubar and main").toBeVisible();
  const sitsBetweenNavbarAndMain = await page.evaluate(() => {
    const header = document.querySelector("header.menubar");
    const profileCard = document.querySelector("[data-profile-card]");
    const main = document.querySelector("main#main");
    if (!header || !profileCard || !main) return false;
    return (
      profileCard.parentElement === header.parentElement &&
      Boolean(header.compareDocumentPosition(profileCard) & Node.DOCUMENT_POSITION_FOLLOWING) &&
      Boolean(profileCard.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING)
    );
  });
  expect(sitsBetweenNavbarAndMain, "profile card sits between the menubar and main").toBe(true);
  await expect(page.locator(".profile-photo")).toHaveAttribute("src", "/profile-512.jpg");
  await expect(page.locator(".profile-photo")).toHaveAttribute("width", "512");
  await expect(page.locator(".profile-photo")).toHaveAttribute("height", "512");
  await expect(page.locator(".profile-photo")).toHaveAttribute("alt", "Clarence Siew");
  await expect(page.locator(".profile-photo")).toHaveAttribute("draggable", "false");
  await expect(page.locator(".profile-tape")).toHaveAttribute("aria-hidden", "true");
  const nonInteractive = await page.locator(".profile-photo").evaluate((element) => {
    const image = element as HTMLImageElement;
    const cardStyle = getComputedStyle(image.closest("[data-profile-card]") as HTMLElement);
    const imageStyle = getComputedStyle(image);
    return {
      draggable: image.draggable,
      cardUserSelect: cardStyle.userSelect,
      imageUserSelect: imageStyle.userSelect,
      imagePointerEvents: imageStyle.pointerEvents
    };
  });
  expect(nonInteractive, "profile photo is not selectable or draggable").toEqual({
    draggable: false,
    cardUserSelect: "none",
    imageUserSelect: "none",
    imagePointerEvents: "none"
  });
  await expect
    .poll(() =>
      page.locator(".profile-photo").evaluate((element) => {
        const image = element as HTMLImageElement;
        return image.complete ? image.naturalWidth : 0;
      })
    )
    .toBe(512);

  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 568]
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/places");
    await expect(page.locator("[data-profile-card]"), `/places at ${width}px has no profile card`).toHaveCount(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(overflow, `/places at ${width}px no horizontal overflow`).toBe(true);
  }

  for (const [width, height] of [
    [1024, 768],
    [1440, 900],
    [1920, 1080]
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const path of paths) {
      const response = await page.goto(path);
      if (path === "/does-not-exist") {
        expect(response?.status(), "404 route status").toBe(404);
      }
      const geometry = await readGeometry();
      const label = `${path} at ${width}px`;
      expect(geometry.cardDisplay, `${label} card displayed`).toBe("block");
      expect(geometry.cardPosition, `${label} card positioned on navbar`).toBe("absolute");
      expect(geometry.mainPosition, `${label} main stays unpositioned under menubar shadow`).toBe("static");
      expect(geometry.card, `${label} card exists`).not.toBeNull();
      expect(geometry.main, `${label} main exists`).not.toBeNull();
      expect(geometry.header, `${label} header exists`).not.toBeNull();
      expect(geometry.photo, `${label} photo exists`).not.toBeNull();
      expect(geometry.tape, `${label} tape exists`).not.toBeNull();
      if (!geometry.card || !geometry.main || !geometry.header || !geometry.photo || !geometry.tape) continue;

      expect(geometry.card.width, `${label} card width`).toBeGreaterThan(60);
      expect(geometry.card.height, `${label} card height`).toBeGreaterThan(60);
      expect(geometry.card.left, `${label} card stays in viewport`).toBeGreaterThanOrEqual(0);
      expect(geometry.card.right, `${label} card left of content boundary`).toBeLessThan(geometry.main.left);
      expect(geometry.card.left, `${label} card left of content boundary`).toBeLessThan(geometry.main.left);
      expect(geometry.card.top, `${label} card top near navbar`).toBeGreaterThanOrEqual(0);
      expect(geometry.card.top, `${label} card taped onto navbar`).toBeLessThan(geometry.header.bottom);
      expect(geometry.card.bottom, `${label} card overhangs into page content`).toBeGreaterThan(geometry.main.top);
      expect(geometry.tape.top, `${label} tape stays in viewport`).toBeGreaterThanOrEqual(0);
      expect(geometry.tape.top, `${label} tape extends above card`).toBeLessThan(geometry.card.top);
      expect(geometry.tape.bottom, `${label} tape overlaps card top`).toBeGreaterThan(geometry.card.top);
      expect(geometry.tapeBackground, `${label} tape is translucent`).toMatch(/rgba\(/);
      expect(geometry.scrollWidth, `${label} no horizontal overflow`).toBeLessThanOrEqual(geometry.viewportWidth);
    }
  }

  for (const [width, height] of [
    [390, 844],
    [320, 568]
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const path of paths) {
      const response = await page.goto(path);
      if (path === "/does-not-exist") {
        expect(response?.status(), "404 route status").toBe(404);
      }
      const geometry = await readGeometry();
      const label = `${path} at ${width}px`;
      if (path !== "/") {
        expect(geometry.cardDisplay, `${label} non-home card hidden`).toBe("none");
        expect(geometry.scrollWidth, `${label} no horizontal overflow`).toBeLessThanOrEqual(geometry.viewportWidth);
        continue;
      }

      expect(geometry.cardDisplay, `${label} home card displayed`).toBe("block");
      expect(geometry.cardPosition, `${label} home card in normal flow`).toBe("relative");
      expect(geometry.card, `${label} home card exists`).not.toBeNull();
      expect(geometry.main, `${label} main exists`).not.toBeNull();
      expect(geometry.header, `${label} header exists`).not.toBeNull();
      expect(geometry.firstStanza, `${label} first stanza exists`).not.toBeNull();
      expect(geometry.tape, `${label} tape exists`).not.toBeNull();
      if (!geometry.card || !geometry.main || !geometry.header || !geometry.firstStanza || !geometry.tape) continue;

      expect(geometry.card.top - geometry.header.bottom, `${label} card gap below navbar`).toBeGreaterThanOrEqual(24);
      expect(geometry.card.width, `${label} larger mobile card width`).toBeGreaterThanOrEqual(140);
      expect(geometry.card.bottom, `${label} card clear of page contents`).toBeLessThanOrEqual(geometry.firstStanza.top);
      expect(geometry.firstStanza.top - geometry.card.bottom, `${label} content gap below card`).toBeGreaterThanOrEqual(32);
      expect(geometry.card.left, `${label} card inside viewport left`).toBeGreaterThanOrEqual(0);
      expect(geometry.card.right, `${label} card inside viewport right`).toBeLessThanOrEqual(geometry.viewportWidth);
      expect(geometry.card.left, `${label} card inside main left`).toBeGreaterThanOrEqual(geometry.main.left);
      expect(geometry.card.right, `${label} card inside main right`).toBeLessThanOrEqual(geometry.main.right);
      expect(Math.abs((geometry.card.left + geometry.card.right) / 2 - width / 2), `${label} card centered`).toBeLessThanOrEqual(4);
      expect(geometry.tape.top - geometry.header.bottom, `${label} tape clears navbar shadow`).toBeGreaterThanOrEqual(20);
      expect(geometry.tape.top, `${label} tape extends above card`).toBeLessThan(geometry.card.top);
      expect(geometry.tape.bottom, `${label} tape overlaps card top`).toBeGreaterThan(geometry.card.top);
      expect(geometry.tapeBackground, `${label} tape is translucent`).toMatch(/rgba\(/);
      expect(geometry.scrollWidth, `${label} no horizontal overflow`).toBeLessThanOrEqual(geometry.viewportWidth);
    }
  }
});
