import { expect, test } from "@playwright/test";

test("WEB-FRAME-005: builds and serves all retained canonical routes and auxiliary endpoints", async ({ request }) => {
  for (const path of [
    "/",
    "/posts",
    "/projects",
    "/places",
    "/rss.xml",
    "/projects.xml",
    "/robots.txt",
    "/sitemap-index.xml"
  ]) {
    expect((await request.get(path)).ok(), path).toBeTruthy();
  }
});

test("WEB-FRAME-005: returns 404 for unknown routes", async ({ request }) => {
  expect((await request.get("/does-not-exist")).status()).toBe(404);
  for (const path of ["/feed", "/about", "/contact", "/interests"]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
});

test("WEB-FRAME-005: does not emit the retired feed route or disclosure query/hash variants", async ({ request }) => {
  expect((await request.get("/feed")).status()).toBe(404);
  const body = await (await request.get("/")).text();
  expect(body).not.toContain("?outline=");
  expect(body).not.toContain("#outline");
});
