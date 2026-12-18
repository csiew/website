import { expect, test } from "@playwright/test";

test("WEB-FRAME-002: shows Home, Projects and Posts tabs on every page and marks the current tab", async ({ page }) => {
  const cases: [string, string | null][] = [
    ["/", "Home"],
    ["/projects", "Projects"],
    ["/projects/tab-shelf", "Projects"],
    ["/posts", "Posts"],
    ["/posts/one-year-of-tab-shelf", "Posts"],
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
      ["Posts", "/posts"]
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

    await expect(nav.locator("a")).toHaveCount(3);
    await expect(nav.locator("button")).toHaveCount(0);
    await expect(page.locator("header.menubar button")).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Contact", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Back", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Feed", exact: true })).toHaveCount(0);
    await expect(page.locator("header.menubar")).toBeVisible();
  }
});

test("WEB-FRAME-003: shows the footer contact anchor, six contact links, RSS, theme control and 24px tap targets on every page", async ({ page }) => {
  const contactNames = ["LinkedIn", "GitHub", "Mastodon", "Bluesky", "Threads", "Instagram"];
  const year = new Date().getFullYear();
  const paths = [
    "/",
    "/projects",
    "/projects/tab-shelf",
    "/posts",
    "/posts/tab-shelf",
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
    await expect(footer).toBeVisible();

    const contact = footer.locator("#contact");
    await expect(contact).toHaveCount(1);
    await expect(contact).toBeVisible();

    await expect(contact.locator('a[target="_blank"]')).toHaveCount(6);

    for (const name of contactNames) {
      const link = contact.getByRole("link", { name: new RegExp(name) });
      await expect(link).toHaveCount(1);
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", /noreferrer/);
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
    for (const path of ["/", "/projects", "/posts", "/posts/one-year-of-tab-shelf", "/tags/react"]) {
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

test("WEB-FRAME-008: merges the active tab into the coloured header band while keeping content on paper", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });

  const getGeometry = (target: typeof page) =>
    target.evaluate(() => {
      const read = (element: Element | null) => {
        if (!(element instanceof HTMLElement)) return null;
        const style = getComputedStyle(element);
        const before = getComputedStyle(element, "::before");
        const after = getComputedStyle(element, "::after");
        const readMask = (pseudo: CSSStyleDeclaration) => {
          const extended = pseudo as CSSStyleDeclaration & {
            maskImage?: string;
            webkitMaskImage?: string;
          };
          return {
            maskImage: extended.maskImage || pseudo.getPropertyValue("mask-image"),
            webkitMaskImage: extended.webkitMaskImage || pseudo.getPropertyValue("-webkit-mask-image")
          };
        };
        const rect = element.getBoundingClientRect();
        return {
          backgroundColor: style.backgroundColor,
          color: style.color,
          paddingTop: style.paddingTop,
          paddingBottom: style.paddingBottom,
          paddingLeft: style.paddingLeft,
          paddingRight: style.paddingRight,
          borderTopLeftRadius: style.borderTopLeftRadius,
          borderTopRightRadius: style.borderTopRightRadius,
          pseudoBefore: {
            content: before.content,
            width: before.width,
            height: before.height,
            backgroundColor: before.backgroundColor,
            ...readMask(before)
          },
          pseudoAfter: {
            content: after.content,
            width: after.width,
            height: after.height,
            backgroundColor: after.backgroundColor,
            ...readMask(after)
          },
          rect: {
            top: rect.top,
            bottom: rect.bottom,
            left: rect.left,
            right: rect.right,
            width: rect.width,
            height: rect.height
          }
        };
      };

      const tabs = Array.from(document.querySelectorAll(".menubar-tab"));
      const tabByText = (label: string) =>
        tabs.find((tab) => tab.textContent?.trim() === label) ?? null;
      const tabsElement = document.querySelector(".menubar-tabs");
      const tabsStyle = tabsElement instanceof HTMLElement ? getComputedStyle(tabsElement) : null;
      const parseGap = (style: CSSStyleDeclaration | null) => {
        if (!style) return 0;
        for (const value of [style.columnGap, style.gap]) {
          const parsed = parseFloat(value);
          if (!Number.isNaN(parsed)) return parsed;
        }
        return 0;
      };
      const tabsGap = parseGap(tabsStyle);

      return {
        nav: read(document.querySelector('nav[aria-label="Primary"]')),
        activeTab: read(document.querySelector('.menubar-tab[aria-current="page"]')),
        homeTab: read(tabByText("Home")),
        projectsTab: read(tabByText("Projects")),
        postsTab: read(tabByText("Posts")),
        tabsGap,
        band: read(document.querySelector(".menubar-band")),
        body: read(document.body),
        main: read(document.querySelector("main"))
      };
    });

  await page.goto("/projects");
  const projects = await getGeometry(page);
  expect(projects.activeTab).not.toBeNull();
  expect(projects.band).not.toBeNull();
  expect(projects.homeTab).not.toBeNull();
  expect(projects.postsTab).not.toBeNull();
  expect(projects.body).not.toBeNull();
  expect(projects.main).not.toBeNull();

  expect(projects.activeTab?.backgroundColor).toBe("rgb(240, 106, 44)");
  expect(projects.band?.backgroundColor).toBe("rgb(240, 106, 44)");
  expect(parseFloat(projects.activeTab?.borderTopLeftRadius ?? "0")).toBeGreaterThanOrEqual(16);
  expect(parseFloat(projects.activeTab?.borderTopRightRadius ?? "0")).toBeGreaterThanOrEqual(16);

  for (const pseudo of [projects.activeTab?.pseudoBefore, projects.activeTab?.pseudoAfter]) {
    expect(pseudo?.content).not.toBe("none");
    expect(pseudo?.content).not.toBe("");
    expect(parseFloat(pseudo?.width ?? "0")).toBeGreaterThan(0);
    expect(parseFloat(pseudo?.height ?? "0")).toBeGreaterThan(0);
    expect(pseudo?.backgroundColor).toBe(projects.activeTab?.backgroundColor);
    expect(
      `${pseudo?.maskImage ?? ""} ${pseudo?.webkitMaskImage ?? ""}`,
      "radial-gradient mask"
    ).toContain("radial-gradient");
  }

  expect(
    Math.abs((projects.activeTab?.rect.height ?? 0) - (projects.homeTab?.rect.height ?? 0)),
    "projects active tab height matches inactive Home tab"
  ).toBeLessThanOrEqual(1);
  for (const tab of [projects.homeTab, projects.postsTab]) {
    expect(
      Math.abs((projects.activeTab?.rect.height ?? 0) - (tab?.rect.height ?? 0)),
      "all menubar tabs share the same height"
    ).toBeLessThanOrEqual(1);
    expect(projects.activeTab?.paddingTop).toBe(tab?.paddingTop);
    expect(projects.activeTab?.paddingBottom).toBe(tab?.paddingBottom);
  }
  expect(projects.tabsGap, "menubar gap at 1440px").toBeLessThanOrEqual(21);
  expect(parseFloat(projects.activeTab?.paddingLeft ?? "0"), "active tab left padding at 1440px").toBeGreaterThanOrEqual(23);
  expect(parseFloat(projects.homeTab?.paddingLeft ?? "0"), "inactive tab left padding at 1440px").toBeGreaterThanOrEqual(23);

  expect(projects.homeTab?.backgroundColor).toBe("rgb(244, 210, 60)");
  expect(projects.postsTab?.backgroundColor).toBe("rgb(67, 198, 172)");
  expect(projects.body?.backgroundColor).toBe("rgb(255, 255, 255)");
  expect(projects.main?.backgroundColor).toBe("rgb(255, 255, 255)");
  expect(projects.main?.rect.top ?? -Infinity).toBeGreaterThanOrEqual((projects.band?.rect.bottom ?? Infinity) - 1);

  await page.goto("/posts");
  const posts = await getGeometry(page);
  expect(posts.activeTab).not.toBeNull();
  expect(posts.band).not.toBeNull();
  expect(posts.activeTab?.backgroundColor).toBe("rgb(67, 198, 172)");
  expect(posts.band?.backgroundColor).toBe("rgb(67, 198, 172)");
  expect(
    Math.abs((posts.activeTab?.rect.height ?? 0) - (posts.homeTab?.rect.height ?? 0)),
    "posts active tab height matches inactive Home tab"
  ).toBeLessThanOrEqual(1);
  for (const tab of [posts.homeTab, posts.projectsTab]) {
    expect(
      Math.abs((posts.activeTab?.rect.height ?? 0) - (tab?.rect.height ?? 0)),
      "all menubar tabs share the same height"
    ).toBeLessThanOrEqual(1);
    expect(posts.activeTab?.paddingTop).toBe(tab?.paddingTop);
    expect(posts.activeTab?.paddingBottom).toBe(tab?.paddingBottom);
  }
  expect(posts.tabsGap, "menubar gap at 1440px").toBeLessThanOrEqual(21);
  expect(parseFloat(posts.activeTab?.paddingLeft ?? "0"), "active tab left padding at 1440px").toBeGreaterThanOrEqual(23);
  expect(parseFloat(posts.homeTab?.paddingLeft ?? "0"), "inactive tab left padding at 1440px").toBeGreaterThanOrEqual(23);
  expect(posts.homeTab?.backgroundColor).toBe("rgb(244, 210, 60)");
  expect(posts.projectsTab?.backgroundColor).toBe("rgb(240, 106, 44)");

  await page.goto("/tags/react");
  const tags = await getGeometry(page);
  expect(tags.activeTab).toBeNull();
  expect(tags.band).not.toBeNull();
  expect(tags.band?.backgroundColor).toBe("rgb(109, 190, 78)");

  await page.goto("/does-not-exist");
  const notFound = await getGeometry(page);
  expect(notFound.activeTab).toBeNull();
  expect(notFound.band).not.toBeNull();
  expect(notFound.band?.backgroundColor).toBe("rgb(59, 166, 221)");

  await page.goto("/projects");
  const button = page.locator("footer [data-theme-cycle]");
  await expect(button).toHaveAttribute("aria-label", /Theme: Auto/);
  await button.click();
  await button.click();
  await expect(button).toHaveAttribute("aria-label", /Theme: Dark/);

  const dark = await getGeometry(page);
  expect(dark.activeTab).not.toBeNull();
  expect(dark.band).not.toBeNull();
  expect(dark.body).not.toBeNull();
  expect(dark.activeTab?.backgroundColor).toBe("rgb(240, 106, 44)");
  expect(dark.band?.backgroundColor).toBe("rgb(240, 106, 44)");
  expect(dark.activeTab?.color).toBe("rgb(17, 17, 17)");
  expect(dark.body?.backgroundColor).toBe("rgb(17, 17, 17)");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator('.menubar-tab[aria-current="page"]')).toBeVisible();
  const homeTab = await page.evaluate(() => {
    const active = document.querySelector('.menubar-tab[aria-current="page"]');
    if (!(active instanceof HTMLElement)) return null;
    const before = getComputedStyle(active, "::before");
    const tabs = document.querySelector(".menubar-tabs");
    const tabsStyle = tabs instanceof HTMLElement ? getComputedStyle(tabs) : null;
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
    const rect = active.getBoundingClientRect();
    return {
      left: rect.left,
      right: rect.right,
      width: rect.width,
      height: rect.height,
      paddingLeft: parseFloat(getComputedStyle(active).paddingLeft),
      gap,
      filletWidth: parseFloat(before.width),
      viewportWidth: window.innerWidth,
      documentScrollWidth: document.documentElement.scrollWidth
    };
  });

  expect(homeTab).not.toBeNull();
  expect(homeTab?.width ?? 0).toBeGreaterThan(0);
  expect(homeTab?.height ?? 0).toBeGreaterThan(0);
  expect(homeTab?.gap ?? Infinity, "menubar gap at 390px").toBeLessThanOrEqual(14);
  expect(homeTab?.paddingLeft ?? 0, "active tab left padding at 390px").toBeGreaterThanOrEqual(15);
  expect(homeTab?.left ?? -Infinity).toBeGreaterThanOrEqual((homeTab?.filletWidth ?? Infinity) - 1);
  expect(homeTab?.right ?? Infinity).toBeLessThanOrEqual(homeTab?.viewportWidth ?? 0);
  expect(homeTab?.documentScrollWidth ?? Infinity).toBeLessThanOrEqual(homeTab?.viewportWidth ?? 0);

  await page.goto("/posts");
  const postsRightTab = await page.evaluate(() => {
    const active = document.querySelector('.menubar-tab[aria-current="page"]');
    const tabs = Array.from(document.querySelectorAll(".menubar-tab"));
    if (!(active instanceof HTMLElement)) return null;
    const after = getComputedStyle(active, "::after");
    const rect = active.getBoundingClientRect();
    return {
      text: active.textContent?.trim(),
      rightmost: tabs.every((tab) => tab.getBoundingClientRect().right <= rect.right + 1),
      right: rect.right,
      filletWidth: parseFloat(after.width),
      viewportWidth: window.innerWidth,
      documentScrollWidth: document.documentElement.scrollWidth
    };
  });

  expect(postsRightTab).not.toBeNull();
  expect(postsRightTab?.text).toBe("Posts");
  expect(postsRightTab?.rightmost).toBe(true);
  expect(postsRightTab?.filletWidth ?? 0).toBeGreaterThan(0);
  expect((postsRightTab?.right ?? Infinity) + (postsRightTab?.filletWidth ?? Infinity)).toBeLessThanOrEqual((postsRightTab?.viewportWidth ?? 0) + 1);
  expect(postsRightTab?.documentScrollWidth ?? Infinity).toBeLessThanOrEqual(postsRightTab?.viewportWidth ?? 0);

  await page.setViewportSize({ width: 320, height: 568 });
  for (const path of ["/", "/projects", "/posts"]) {
    await page.goto(path);
    const narrowTabs = await page.evaluate(() => {
      const tabs = document.querySelector(".menubar-tabs");
      if (!(tabs instanceof HTMLElement)) return null;
      return {
        scrollWidth: tabs.scrollWidth,
        clientWidth: tabs.clientWidth
      };
    });

    expect(narrowTabs, `${path} at 320px`).not.toBeNull();
    expect(narrowTabs?.scrollWidth ?? Infinity, `${path} at 320px`).toBeLessThanOrEqual(narrowTabs?.clientWidth ?? 0);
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

      let contentLeft: number | null = null;
      if (contentKind === "home") {
        contentLeft = homePosterInnerLeft;
      } else if (contentKind === "article") {
        contentLeft = readBox(".article-header")?.left ?? null;
      } else {
        contentLeft = readBox(".page-title")?.left ?? null;
      }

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
  expectNear(mobile.band?.left, 0, 1, "mobile band left");
  expect(mobile.scrollWidth, "mobile no horizontal overflow").toBeLessThanOrEqual(mobile.innerWidth);
});
