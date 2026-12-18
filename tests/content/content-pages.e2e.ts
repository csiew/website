import { expect, test, type Page } from "@playwright/test";

const PROJECT_GLYPHS: Record<string, string> = {
  "Tab Shelf": "browser-panel",
  BiscuitWM: "windows",
  Brioche: "blocks",
  Cardo: "brackets",
  Cast: "podcast",
  Podzol: "terminal",
  md2magic: "markdown",
  "Antorca Linux": "disc",
  "illume OS": "desktop",
  TransitSafe: "phone"
};

const normalised = (value: string) => value.replace(/\s+/g, " ").trim();

async function rowTitles(page: Page): Promise<string[]> {
  return (await page.locator(".index-row .index-title").allTextContents()).map(normalised);
}

test("WEB-CONTENT-001: projects index lists all ten projects with purposeful glyph markers and working links", async ({ page }) => {
  await page.goto("/projects");

  await expect(page.locator("h1.page-title")).toHaveText("Projects.");

  const rows = page.locator(".index-row");
  await expect(rows).toHaveCount(10);

  const titles = await rowTitles(page);
  expect(titles[0]).toBe("Tab Shelf");
  expect(titles[titles.length - 1]).toBe("illume OS");

  for (let index = 0; index < 10; index += 1) {
    const row = rows.nth(index);
    const title = normalised((await row.locator(".index-title").textContent()) ?? "");
    const expectedGlyph = PROJECT_GLYPHS[title];
    expect(expectedGlyph, `glyph mapping for ${title}`).toBeTruthy();

    const glyph = row.locator(".glyph");
    await expect(glyph).toHaveCount(1);
    await expect(glyph).toHaveAttribute("data-glyph", expectedGlyph ?? "");
    await expect(glyph).toHaveAttribute("aria-hidden", "true");
    const glyphBox = await glyph.boundingBox();
    expect(glyphBox?.width ?? 0, `${title} glyph width`).toBeGreaterThan(0);
    expect(glyphBox?.height ?? 0, `${title} glyph height`).toBeGreaterThan(0);
    const titleFontSize = await row
      .locator(".index-title")
      .evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
    expect(glyphBox?.width ?? 0, `${title} glyph width is at least 40px`).toBeGreaterThanOrEqual(40);
    expect(
      (glyphBox?.width ?? 0) / titleFontSize,
      `${title} glyph to title size ratio is at least 1.0`
    ).toBeGreaterThanOrEqual(1.0);
    await expect(row.locator(".shape-glyph")).toHaveCount(0);

    const link = row.locator(".index-title a");
    await expect(link).toHaveCount(1);
    const href = await link.getAttribute("href");
    expect(href ?? "").toMatch(/^\/projects\//);

    const meta = normalised(await row.locator(".index-meta").textContent() ?? "");
    expect(meta.length).toBeGreaterThan(0);

    const tagCount = await row.locator(".tag-list li").count();
    expect(tagCount).toBeLessThanOrEqual(5);
  }

  await expect(page.locator(".shape-glyph")).toHaveCount(0);

  const biscuitRow = page.locator(".index-row").filter({
    has: page.locator(".index-title a", { hasText: /^BiscuitWM$/ })
  });
  await expect(biscuitRow).toHaveCount(1);
  await Promise.all([
    page.waitForURL("**/projects/biscuitwm"),
    biscuitRow.locator(".index-title a").click()
  ]);
  await expect(page.locator("h1")).toHaveText("BiscuitWM");
});

test("WEB-CONTENT-002: posts index excludes the private post and links each public post", async ({ page }) => {
  await page.goto("/posts");

  await expect(page.locator("h1.page-title")).toHaveText("Posts.");

  const rows = page.locator(".index-row");
  await expect(rows).toHaveCount(5);

  const titles = await rowTitles(page);
  expect(titles[0]).toBe("One Year of Tab Shelf");
  expect(titles[titles.length - 1]).toBe("A new blog, a new static site generator");

  await expect(page.locator("body")).not.toContainText("Different crowds");

  for (let index = 0; index < 5; index += 1) {
    const row = rows.nth(index);
    const link = row.locator(".index-title a");
    await expect(link).toHaveCount(1);
    const href = await link.getAttribute("href");
    expect(href ?? "").toMatch(/^\/posts\//);

    const meta = normalised(await row.locator(".index-meta").textContent() ?? "");
    expect(meta.length).toBeGreaterThan(0);

    const glyph = row.locator('svg.glyph[data-glyph="note"]');
    await expect(glyph).toHaveCount(1);
    await expect(glyph).toHaveAttribute("aria-hidden", "true");
    const glyphBox = await glyph.boundingBox();
    expect(glyphBox?.width ?? 0, `row ${index} note glyph width`).toBeGreaterThan(0);
    expect(glyphBox?.height ?? 0, `row ${index} note glyph height`).toBeGreaterThan(0);
    const titleFontSize = await row
      .locator(".index-title")
      .evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
    expect(glyphBox?.width ?? 0, `row ${index} note glyph width is at least 40px`).toBeGreaterThanOrEqual(40);
    expect(
      (glyphBox?.width ?? 0) / titleFontSize,
      `row ${index} note glyph to title size ratio is at least 1.0`
    ).toBeGreaterThanOrEqual(1.0);
    await expect(row.locator(".shape-glyph")).toHaveCount(0);

    const tagCount = await row.locator(".tag-list li").count();
    expect(tagCount).toBeLessThanOrEqual(5);
  }

  await expect(page.locator(".shape-glyph")).toHaveCount(0);

  await Promise.all([
    page.waitForURL("**/posts/tab-shelf"),
    page.getByRole("link", { name: "Tab Shelf", exact: true }).click()
  ]);
  await expect(page.locator("h1")).toHaveText("Tab Shelf");
});

test("WEB-CONTENT-003: project detail shows metadata, safe external links and available screenshots", async ({ page }) => {
  await page.goto("/projects/biscuitwm");

  await expect(page.locator("h1")).toHaveText("BiscuitWM");
  await expect(page.locator(".article-subtitle")).toContainText(/Experimental window manager/);

  await expect(page.locator(".article-glyph")).toHaveCount(0);
  await expect(page.locator(".article-header .glyph")).toHaveCount(0);
  await expect(page.locator(".shape-glyph")).toHaveCount(0);

  const body = page.locator(".article-body");
  await expect(body).toBeVisible();
  const bodyFontSize = await body.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
  expect(bodyFontSize).toBeGreaterThanOrEqual(17);

  await expect(page.locator(".project-stack")).toContainText("Python");
  await expect(page.locator(".article-meta")).toContainText(/2020\s*[-–]\s*2021/);
  const projectTags = page.locator(".article-header .tag-list a");
  await expect(projectTags).toHaveCount(5);
  await expect(page.locator(".article-header .tag-list")).toContainText(/python/i);

  const links = page.locator(".project-links a");
  await expect(links).toHaveCount(2);
  const hrefs: string[] = [];
  for (let index = 0; index < 2; index += 1) {
    const link = links.nth(index);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noreferrer/);
    hrefs.push((await link.getAttribute("href")) ?? "");
  }
  expect(hrefs).toContain("https://csiew.github.io/BiscuitWM");
  expect(hrefs).toContain("https://github.com/csiew/BiscuitWM");

  const screenshots = page.locator(".project-screenshots img");
  await expect(screenshots).toHaveCount(1);
  await expect(screenshots.first()).toHaveAttribute("src", "/content/projects/biscuitwm/biscuitwm.png");
  await screenshots.first().scrollIntoViewIfNeeded();
  await expect.poll(async () => screenshots.first().evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);

  const projectTitleTop = await page
    .locator("h1.article-title")
    .evaluate((element) => element.getBoundingClientRect().top + window.scrollY);
  await page.goto("/posts/one-year-of-tab-shelf");
  const postTitleTop = await page
    .locator("h1.article-title")
    .evaluate((element) => element.getBoundingClientRect().top + window.scrollY);
  expect(
    Math.abs(projectTitleTop - postTitleTop),
    `project and post detail title starting heights differ (project ${projectTitleTop}, post ${postTitleTop})`
  ).toBeLessThanOrEqual(1);
});

test("WEB-CONTENT-004: post detail renders readable Markdown and keeps the private post noindex", async ({ page }) => {
  await page.goto("/posts/one-year-of-tab-shelf");

  await expect(page.locator("h1.article-title")).toHaveText("One Year of Tab Shelf");
  await expect(page.locator('time[datetime="2024-06-10T07:30:41.687Z"]')).toHaveCount(1);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1.article-title")).toHaveCount(1);
  await expect(page.locator(".shape-glyph")).toHaveCount(0);

  const body = page.locator(".article-body");
  const bodyFontSize = await body.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
  expect(bodyFontSize).toBeGreaterThanOrEqual(17);

  expect(await body.locator("h1").count()).toBe(0);
  expect(await body.locator("img").count()).toBeGreaterThanOrEqual(1);
  expect(await body.locator("h2").count()).toBeGreaterThanOrEqual(1);
  expect(await body.locator("blockquote").count()).toBeGreaterThanOrEqual(1);
  expect(await body.locator("ul").count()).toBeGreaterThanOrEqual(1);
  expect(await body.locator('a[target="_blank"][rel*="noreferrer"]').count()).toBeGreaterThanOrEqual(1);

  await page.goto("/posts/different-crowds");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1.article-title")).toHaveText("Different crowds");
  await expect(page.locator(".shape-glyph")).toHaveCount(0);

  const privateBody = page.locator(".article-body");
  const privateBodyFontSize = await privateBody.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
  expect(privateBodyFontSize).toBeGreaterThanOrEqual(17);
});

test("WEB-CONTENT-005: tag page groups matching projects and posts under their section labels", async ({ page }) => {
  await page.goto("/tags/react");

  await expect(page.locator("h1.page-title")).toHaveText("#react");

  const labels = page.locator("h2.section-label");
  await expect(labels).toHaveCount(2);
  expect((await labels.allTextContents()).map(normalised)).toEqual(["Projects", "Writing"]);

  const projectsList = page.locator("h2.section-label", { hasText: "Projects" }).locator("xpath=following-sibling::ol[contains(concat(' ', normalize-space(@class), ' '), ' index-list ')][1]");
  await expect(projectsList.locator(".index-row")).toHaveCount(2);
  expect(await projectsList.locator(".index-title").allTextContents().then((items) => items.map(normalised))).toEqual(["Tab Shelf", "Brioche"]);
  expect(
    await projectsList
      .locator(".index-row .glyph")
      .evaluateAll((glyphs) => glyphs.map((glyph) => glyph.getAttribute("data-glyph")))
  ).toEqual(["browser-panel", "blocks"]);

  const postsList = page.locator("h2.section-label", { hasText: "Writing" }).locator("xpath=following-sibling::ol[contains(concat(' ', normalize-space(@class), ' '), ' index-list ')][1]");
  await expect(postsList.locator(".index-row")).toHaveCount(3);
  expect(await postsList.locator(".index-title").allTextContents().then((items) => items.map(normalised))).toEqual([
    "One Year of Tab Shelf",
    "Tab Shelf",
    "Adventures in Frontend"
  ]);
  expect(
    await postsList
      .locator(".index-row .glyph")
      .evaluateAll((glyphs) => glyphs.map((glyph) => glyph.getAttribute("data-glyph")))
  ).toEqual(["note", "note", "note"]);
  await expect(page.locator(".shape-glyph")).toHaveCount(0);

  await expect(page.locator("body")).not.toContainText("Different crowds");
  await expect(page.locator("h3.index-title")).toHaveCount(5);
  await expect(page.locator("h2.index-title")).toHaveCount(0);

  const socialMediaResponse = await page.goto("/tags/social-media");
  expect(socialMediaResponse?.status()).toBe(404);
  const personalResponse = await page.goto("/tags/personal");
  expect(personalResponse?.status()).toBe(404);
});

test("WEB-CONTENT-006: inner pages keep no horizontal overflow and a readable body column at four widths", async ({ page }) => {
  const pages = [
    { path: "/projects", kind: "index" },
    { path: "/posts", kind: "index" },
    { path: "/projects/biscuitwm", kind: "article" },
    { path: "/posts/one-year-of-tab-shelf", kind: "article" },
    { path: "/posts/frontend-adventures", kind: "article" },
    { path: "/posts/new-blog-site-generator", kind: "article" },
    { path: "/projects/transitsafe", kind: "article" },
    { path: "/tags/react", kind: "index" },
    { path: "/tags/webdev", kind: "index" },
    { path: "/does-not-exist", kind: "notfound" }
  ] as const;
  const widths = [320, 390, 768, 1440];
  const problems: string[] = [];

  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });

    for (const target of pages) {
      const response = await page.goto(target.path);
      if (target.path === "/does-not-exist") {
        expect(response?.status()).toBe(404);
      }
      await page.evaluate(() => document.fonts.ready);

      const metrics = await page.evaluate(() => {
        const innerWidth = window.innerWidth;
        const scrollWidth = document.documentElement.scrollWidth;
        const main = document.querySelector<HTMLElement>("main");
        const mainRect = main
          ? (() => {
              const rect = main.getBoundingClientRect();
              return { left: rect.left, right: rect.right, width: rect.width };
            })()
          : null;
        const mainContentRect = main
          ? (() => {
              const rect = main.getBoundingClientRect();
              const style = getComputedStyle(main);
              return {
                left: rect.left + Number.parseFloat(style.paddingLeft),
                right: rect.right - Number.parseFloat(style.paddingRight)
              };
            })()
          : null;
        const rows = [...document.querySelectorAll<HTMLElement>(".index-row")].map((row) => {
          const rect = row.getBoundingClientRect();
          return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
        });
        const rowGlyphs = [...document.querySelectorAll<SVGElement>(".index-row .glyph")].map((glyph) => {
          const rect = glyph.getBoundingClientRect();
          return {
            left: rect.left,
            right: rect.right,
            width: rect.width,
            height: rect.height
          };
        });
        const title = document.querySelector<HTMLElement>(".page-title");
        const titleRect = title ? title.getBoundingClientRect() : null;
        const articleTitle = document.querySelector<HTMLElement>(".article-title");
        const articleTitleRect = articleTitle ? articleTitle.getBoundingClientRect() : null;
        const articleHeader = document.querySelector<HTMLElement>(".article-header");
        const articleHeaderRect = articleHeader
          ? (() => {
              const rect = articleHeader.getBoundingClientRect();
              return { left: rect.left, right: rect.right, width: rect.width };
            })()
          : null;
        const body = document.querySelector<HTMLElement>(".article-body");
        const articleBodyRect = body
          ? (() => {
              const rect = body.getBoundingClientRect();
              return { left: rect.left, right: rect.right, width: rect.width };
            })()
          : null;
        let bodyFontSize: number | null = null;
        let charsPerLine: number | null = null;
        if (body) {
          const style = getComputedStyle(body);
          bodyFontSize = Number.parseFloat(style.fontSize);
          if (innerWidth >= 768) {
            const probe = document.createElement("span");
            probe.style.position = "absolute";
            probe.style.visibility = "hidden";
            probe.style.whiteSpace = "pre";
            probe.style.fontFamily = style.fontFamily;
            probe.style.fontSize = style.fontSize;
            probe.style.fontWeight = style.fontWeight;
            probe.style.fontStyle = style.fontStyle;
            probe.style.letterSpacing = style.letterSpacing;
            probe.textContent = "0".repeat(100);
            document.body.appendChild(probe);
            const chWidth = probe.getBoundingClientRect().width / 100;
            probe.remove();
            if (chWidth > 0) {
              charsPerLine = body.clientWidth / chWidth;
            }
          }
        }
        return {
          innerWidth,
          scrollWidth,
          mainRect,
          mainContentRect,
          rows,
          firstRow: rows[0] ?? null,
          lastRow: rows[rows.length - 1] ?? null,
          rowGlyphs,
          hasPageTitle: Boolean(title),
          titleRect: titleRect ? { left: titleRect.left, right: titleRect.right } : null,
          hasArticleTitle: Boolean(articleTitle),
          articleTitleRect: articleTitleRect ? { left: articleTitleRect.left, right: articleTitleRect.right } : null,
          articleHeaderRect,
          articleBodyRect,
          bodyFontSize,
          charsPerLine
        };
      });

      const label = `viewport ${width}px at ${target.path}`;

      if (metrics.scrollWidth > metrics.innerWidth) {
        problems.push(`${label}: horizontal overflow ${metrics.scrollWidth} > ${metrics.innerWidth}`);
      }

      const centerDelta = (rect: { left: number; right: number }) =>
        Math.abs(rect.left - (metrics.innerWidth - rect.right));

      if (!metrics.mainRect) {
        problems.push(`${label}: missing main`);
      } else if (centerDelta(metrics.mainRect) > 1) {
        problems.push(
          `${label}: main is not centered in viewport (left ${metrics.mainRect.left}, right ${metrics.mainRect.right})`
        );
      }
      if (!metrics.mainContentRect) {
        problems.push(`${label}: missing main content box`);
      }

      if (width >= 1440) {
        if (metrics.mainRect && metrics.mainRect.width > 801) {
          problems.push(`${label}: main width ${metrics.mainRect.width} > 801`);
        }

        for (const [edge, row] of [
          ["first", metrics.firstRow],
          ["last", metrics.lastRow]
        ] as const) {
          if (row && Math.abs(row.left - (metrics.innerWidth - row.right)) > 2) {
            problems.push(`${label}: ${edge} row is not centered (left ${row.left}, right ${row.right})`);
          }
        }

        if (target.kind === "article") {
          if (!metrics.articleHeaderRect) {
            problems.push(`${label}: missing .article-header`);
          } else if (centerDelta(metrics.articleHeaderRect) > 2.5) {
            problems.push(
              `${label}: .article-header is not centered (left ${metrics.articleHeaderRect.left}, right ${metrics.articleHeaderRect.right})`
            );
          }
        }
      }

      if (target.kind === "article") {
        if (!metrics.articleHeaderRect) {
          problems.push(`${label}: missing .article-header`);
        }
        if (!metrics.articleBodyRect) {
          problems.push(`${label}: missing .article-body`);
        }
        if (metrics.articleHeaderRect && metrics.articleBodyRect) {
          if (Math.abs(metrics.articleHeaderRect.left - metrics.articleBodyRect.left) > 2) {
            problems.push(
              `${label}: .article-header left ${metrics.articleHeaderRect.left} and .article-body left ${metrics.articleBodyRect.left} are not aligned`
            );
          }
          if (metrics.mainContentRect) {
            if (
              metrics.articleHeaderRect.left < metrics.mainContentRect.left - 1 ||
              metrics.articleHeaderRect.right > metrics.mainContentRect.right + 1
            ) {
              problems.push(
                `${label}: .article-header outside centered content column (${metrics.articleHeaderRect.left}..${metrics.articleHeaderRect.right}, content ${metrics.mainContentRect.left}..${metrics.mainContentRect.right})`
              );
            }
            if (
              metrics.articleBodyRect.left < metrics.mainContentRect.left - 1 ||
              metrics.articleBodyRect.right > metrics.mainContentRect.right + 1
            ) {
              problems.push(
                `${label}: .article-body outside centered content column (${metrics.articleBodyRect.left}..${metrics.articleBodyRect.right}, content ${metrics.mainContentRect.left}..${metrics.mainContentRect.right})`
              );
            }
          }
        }
      }

      if (target.kind === "index") {
        metrics.rows.forEach((row, index) => {
          if (Math.abs(row.left - (metrics.innerWidth - row.right)) > 2) {
            problems.push(
              `${label}: row ${index} outer margins differ by more than 2px (left ${row.left}, right ${row.right})`
            );
          }
          if (
            metrics.mainContentRect &&
            (row.left < metrics.mainContentRect.left - 1 || row.right > metrics.mainContentRect.right + 1)
          ) {
            problems.push(
              `${label}: row ${index} outside centered content column (${row.left}..${row.right}, content ${metrics.mainContentRect.left}..${metrics.mainContentRect.right})`
            );
          }
        });
      }

      metrics.rows.forEach((row, index) => {
        if (row.left < -1 || row.right > metrics.innerWidth + 1) {
          problems.push(`${label}: row ${index} out of viewport (${row.left}..${row.right})`);
        }
        const next = metrics.rows[index + 1];
        if (next && next.top < row.bottom - 1) {
          problems.push(`${label}: row ${index} overlaps row ${index + 1}`);
        }
      });

      metrics.rowGlyphs.forEach((glyph, index) => {
        if (glyph.left < 0 || glyph.right > metrics.innerWidth + 1) {
          problems.push(`${label}: row glyph ${index} out of viewport (${glyph.left}..${glyph.right})`);
        }
        if (glyph.width <= 0 || glyph.height <= 0) {
          problems.push(`${label}: row glyph ${index} has zero size ${glyph.width}x${glyph.height}`);
        }
        if (glyph.width < 35.5 || glyph.height < 35.5) {
          problems.push(
            `${label}: row glyph ${index} smaller than 2.25rem minimum (${glyph.width}x${glyph.height})`
          );
        }
        if (glyph.width > 52.5 || glyph.height > 52.5) {
          problems.push(
            `${label}: row glyph ${index} larger than 3.25rem maximum (${glyph.width}x${glyph.height})`
          );
        }
      });

      if (target.kind === "index" || target.kind === "notfound") {
        if (!metrics.hasPageTitle) {
          problems.push(`${label}: missing .page-title`);
        } else if (metrics.titleRect && (metrics.titleRect.left < -1 || metrics.titleRect.right > metrics.innerWidth + 1)) {
          problems.push(`${label}: .page-title out of viewport (${metrics.titleRect.left}..${metrics.titleRect.right})`);
        }
      }

      if (target.kind === "article") {
        if (!metrics.hasArticleTitle) {
          problems.push(`${label}: missing .article-title`);
        } else if (metrics.articleTitleRect && (metrics.articleTitleRect.left < -1 || metrics.articleTitleRect.right > metrics.innerWidth + 1)) {
          problems.push(`${label}: .article-title out of viewport (${metrics.articleTitleRect.left}..${metrics.articleTitleRect.right})`);
        }
        if (metrics.bodyFontSize === null || metrics.bodyFontSize < 17) {
          problems.push(`${label}: .article-body font-size ${metrics.bodyFontSize} < 17px`);
        }
        if (width >= 768) {
          if (metrics.charsPerLine === null || metrics.charsPerLine < 60 || metrics.charsPerLine > 72) {
            problems.push(`${label}: .article-body measure ${metrics.charsPerLine} not between 60 and 72ch`);
          }
        }
      }
    }
  }

  expect(problems, problems.join("\n")).toEqual([]);
});

test("WEB-FRAME-006: unknown URLs show the 404 page with its lost-page glyph and home link", async ({ page }) => {
  const response = await page.goto("/does-not-exist");

  expect(response?.status()).toBe(404);
  await expect(page.locator("h1.page-title")).toHaveText("404.");

  const glyph = page.locator('.not-found-glyph[data-glyph="lost-page"]');
  await expect(glyph).toHaveCount(1);
  await expect(glyph).toHaveAttribute("aria-hidden", "true");
  await expect(glyph).toHaveAttribute("focusable", "false");
  const glyphBox = await glyph.boundingBox();
  expect(glyphBox?.width ?? 0, "not-found glyph width").toBeGreaterThan(0);
  expect(glyphBox?.height ?? 0, "not-found glyph height").toBeGreaterThan(0);

  await expect(page.locator(".shape-glyph")).toHaveCount(0);
  await expect(page.locator(".not-found-shapes")).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator('img[src="/not-found.png"]')).toHaveCount(0);

  const homeLink = page.getByRole("link", { name: "Back to homepage", exact: true });
  await expect(homeLink).toHaveCount(1);
  await expect(homeLink).toHaveAttribute("href", "/");

  await Promise.all([
    page.waitForURL((url) => url.pathname === "/"),
    homeLink.click()
  ]);
  expect(new URL(page.url()).pathname).toBe("/");
  await expect(page.locator(".home-poster")).toBeVisible();
});
