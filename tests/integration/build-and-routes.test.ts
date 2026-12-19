import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

describe("built routes", () => {
  it("WEB-FRAME-005: builds and serves all retained canonical routes and auxiliary endpoints", () => {
    for (const path of [
      "dist/index.html",
      "dist/posts/index.html",
      "dist/projects/index.html",
      "dist/places/index.html",
      "dist/rss.xml",
      "dist/projects.xml",
      "dist/robots.txt",
      "dist/sitemap-index.xml",
      "dist/404.html"
    ]) {
      expect(existsSync(resolve(root, path)), path).toBe(true);
    }
  });

  it("WEB-FRAME-005: emits sitemap, 404 fallback and metadata for home and detail routes", () => {
    expect(existsSync(resolve(root, "dist/sitemap-index.xml"))).toBe(true);
    expect(existsSync(resolve(root, "dist/404.html"))).toBe(true);

    const home = read("dist/index.html");
    expect(home).toMatch(/<link rel="canonical" href="[^"]+"/);
    expect(home).toMatch(/<meta property="og:title" content="[^"]+"/);
    expect(home).toContain('type="application/ld+json"');

    const detailPath = "dist/projects/tab-shelf/index.html";
    expect(existsSync(resolve(root, detailPath))).toBe(true);
    const detail = read(detailPath);
    expect(detail).toMatch(/<link rel="canonical" href="[^"]*\/projects\/tab-shelf"/);
    expect(detail).toMatch(/<meta name="description" content="[^"]+"/);

    const placesPath = "dist/places/index.html";
    expect(existsSync(resolve(root, placesPath)), placesPath).toBe(true);
    const places = read(placesPath);
    expect(places).toMatch(/<link rel="canonical" href="https:\/\/www\.clarencesiew\.com\/places\/?"/);
    expect(places).toContain('content="Places to visit and eat at, plotted on a map."');
    expect(places).toMatch(/<meta property="og:title" content="[^"]*Places[^"]*"/);
    expect(places).toContain("Places.");

    const sitemaps = readdirSync(resolve(root, "dist"))
      .filter((name) => /^sitemap.*\.xml$/.test(name))
      .map((name) => read(`dist/${name}`))
      .join("\n");
    expect(sitemaps).toMatch(/https:\/\/www\.clarencesiew\.com\/places\/?</);
  });

  it("WEB-FRAME-005: does not emit the retired feed route or disclosure query/hash variants", () => {
    expect(existsSync(resolve(root, "dist/feed/index.html"))).toBe(false);
    const home = read("dist/index.html");
    expect(home).not.toContain("?outline=");
    expect(home).not.toContain("#outline");
    expect(home).not.toContain("data-outline-node");
    expect(home).not.toContain("data-outline-link");
    expect(home).not.toContain("pushState");
    expect(home).not.toContain("location.hash");
    expect(home).not.toContain("URLSearchParams");
  });

  it("WEB-FRAME-005: does not emit retired About, Contact, or Interests routes", () => {
    expect(existsSync(resolve(root, "dist/about/index.html"))).toBe(false);
    expect(existsSync(resolve(root, "dist/contact/index.html"))).toBe(false);
    expect(existsSync(resolve(root, "dist/interests/index.html"))).toBe(false);
  });
});
