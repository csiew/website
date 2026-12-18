import { expect, test } from "@playwright/test";

// Exercises the reduced-motion path too, and keeps software-rendered CI runs quick.
test.use({ reducedMotion: "reduce" });
test.setTimeout(60_000);

async function waitForDesk(page: import("@playwright/test").Page) {
  await page.waitForSelector('.desk[data-ready="true"]', { timeout: 15_000 });
  // Let the focus framing settle before measuring or clicking.
  await page.waitForTimeout(650);
}

test("opens the home page centred with other pages reduced to edge sticky notes", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await waitForDesk(page);

  const stage = page.locator("[data-desk]");
  await expect(stage).toHaveAttribute("data-mode", "home");
  await expect(page.locator(".sheet-content .about")).toBeVisible();
  await expect(page.locator("[data-sheet-sticky]")).toHaveText("home");

  const geometry = await page.evaluate(() => {
    const desk = document.querySelector<HTMLElement>("[data-desk]")!.getBoundingClientRect();
    const sheet = document.querySelector<HTMLElement>(".sheet-paper")!.getBoundingClientRect();
    const hotspots = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-sheet-hotspot]:not([hidden])")).map((button) => {
      const rect = button.getBoundingClientRect();
      return {
        id: button.dataset.sheetHotspot,
        label: button.getAttribute("aria-label"),
        left: rect.left,
        right: rect.right,
        width: rect.width,
        height: rect.height
      };
    });

    return {
      deskCenter: [desk.left + desk.width / 2, desk.top + desk.height / 2],
      sheetCenter: [sheet.left + sheet.width / 2, sheet.top + sheet.height / 2],
      hotspots
    };
  });

  expect(Math.abs(geometry.sheetCenter[0] - geometry.deskCenter[0])).toBeLessThan(2);
  expect(Math.abs(geometry.sheetCenter[1] - geometry.deskCenter[1])).toBeLessThan(2);

  expect(geometry.hotspots.map((item) => item.id).sort()).toEqual(["posts", "projects"]);

  const posts = geometry.hotspots.find((item) => item.id === "posts")!;
  const projects = geometry.hotspots.find((item) => item.id === "projects")!;

  // Only the sticky tab sits in the frame, so its clickable area is note-sized and hugs an edge.
  expect(posts.label).toBe("Open the Posts page");
  expect(projects.label).toBe("Open the Projects page");
  expect(posts.width).toBeLessThan(170);
  expect(posts.height).toBeLessThan(150);
  expect(posts.left).toBeLessThan(60);
  expect(projects.left).toBeGreaterThan(1440 - 230);
});

test("brings a page into the centre, scrolls it, and returns home when clicking outside", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await waitForDesk(page);

  await page.getByRole("button", { name: "Open the Projects page" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect.poll(async () => page.locator("[data-desk]").getAttribute("data-mode")).toBe("page");
  await expect(page.locator("[data-sheet-sticky]")).toHaveText("projects");
  await expect(page.locator(".sheet-content > h2").first()).toHaveText("Projects");

  const scroll = page.locator("[data-sheet-scroll]");
  const before = await scroll.evaluate((element) => ({ scrollTop: element.scrollTop, scrollHeight: element.scrollHeight, clientHeight: element.clientHeight }));
  expect(before.scrollHeight).toBeGreaterThan(before.clientHeight);

  await scroll.hover();
  await page.mouse.wheel(0, 700);
  await expect.poll(async () => scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(100);

  const stage = await page.locator("[data-desk]").boundingBox();
  await page.locator("[data-desk-canvas]").click({ position: { x: stage!.width / 2, y: 16 } });

  await expect(page).toHaveURL(/\/$/);
  await expect.poll(async () => page.locator("[data-desk]").getAttribute("data-mode")).toBe("home");
  await expect(page.locator(".sheet-content .about")).toBeVisible();
  await expect(page.locator("[data-sheet-sticky]")).toHaveText("home");
  await expect(page.getByRole("button", { name: "Open the Posts page" })).toBeVisible();
});

test("folds a deep-linked page away to the centred home page", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/posts/one-year-of-tab-shelf");
  await waitForDesk(page);

  await expect(page.locator("[data-desk]")).toHaveAttribute("data-mode", "page");
  await expect(page.locator("[data-sheet-sticky]")).toHaveText("One Year of Tab Shelf");
  await expect(page.locator(".sheet-content h2").first()).toContainText("One Year of Tab Shelf");

  await page.locator("[data-sheet-close]").click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".sheet-content .about")).toBeVisible();
  await expect(page.locator("[data-sheet-sticky]")).toHaveText("home");
  await expect(page.locator("[data-desk]")).toHaveAttribute("data-mode", "home");

  // Existing routes still work from the restored home page.
  await page.getByRole("button", { name: "Open the Posts page" }).click();
  await expect(page).toHaveURL(/\/posts$/);
  await page.getByRole("link", { name: "Adventures in Frontend", exact: true }).first().click();
  await expect(page).toHaveURL(/\/posts\/frontend-adventures$/);
  await expect(page.locator("[data-sheet-sticky]")).toHaveText("Adventures in Frontend");
});

test("uses sticky page tabs to switch pages on a narrow viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/posts");
  await waitForDesk(page);

  const tabs = page.getByRole("navigation", { name: "Pages on the desk" });
  await expect(tabs).toBeVisible();
  await expect(tabs.getByRole("button", { name: "posts" })).toHaveAttribute("aria-current", "page");

  await tabs.getByRole("button", { name: "home" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".sheet-content .about")).toBeVisible();
  await expect(tabs.getByRole("button", { name: "home" })).toHaveAttribute("aria-current", "page");

  await tabs.getByRole("button", { name: "projects" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.locator("[data-sheet-sticky]")).toHaveText("projects");
  await expect(tabs.getByRole("button", { name: "projects" })).toHaveAttribute("aria-current", "page");
});
