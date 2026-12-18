import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const read = (path: string) => {
  const file = resolve(root, path);
  return existsSync(file) ? readFileSync(file, "utf8") : "";
};
const exists = (path: string) => existsSync(resolve(root, path));

const PROJECT_GLYPHS: [string, string][] = [
  ["tab-shelf", "browser-panel"],
  ["biscuitwm", "windows"],
  ["brioche", "blocks"],
  ["cardo", "brackets"],
  ["cast", "podcast"],
  ["podzol", "terminal"],
  ["md2magic", "markdown"],
  ["antorca-linux", "disc"],
  ["illume-os", "desktop"],
  ["transitsafe", "phone"]
];

describe("Content pages", () => {
  it("WEB-CONTENT-001: ProjectList renders glyph markers, titles, durations and tag lists", () => {
    const projectList = read("src/components/ProjectList.astro");
    const projectsIndex = read("src/pages/projects/index.astro");
    const contentConfig = read("src/content.config.ts");

    expect(projectList).toMatch(/import\s+Glyph\s+from/);
    expect(projectList).toMatch(/import\s+TagList\s+from/);
    expect(projectList).not.toContain("ShapeGlyph");
    expect(projectList).toContain('class="index-list"');
    expect(projectList).toContain('class="index-row"');
    expect(projectList).toContain('class="index-title"');
    expect(projectList).toContain('class="index-subtitle"');
    expect(projectList).toContain("project.data.glyph");
    expect(projectList).toContain("index-glyph");
    expect(projectList).toMatch(/<Glyph\b/);
    expect(projectList).toContain("durationLabel");
    expect(projectList).toContain("/projects/${project.data.slug}");
    expect(projectList).toContain("TagList");
    expect(projectList).toContain("limit={5}");
    expect(projectList).not.toContain("section.link-list");

    expect(projectsIndex).toContain('<h1 class="page-title">Projects.</h1>');
    expect(projectsIndex).toContain("ProjectList");
    expect(projectsIndex).toContain('page="projects"');

    expect(contentConfig).toContain("glyph");
    expect(contentConfig).toMatch(/PROJECT_GLYPH_NAMES|z\.enum/);

    for (const [slug, glyph] of PROJECT_GLYPHS) {
      const markdown = read(`src/content/projects/${slug}.md`);
      const actual = markdown.match(/^glyph:\s*"([^"]+)"/m)?.[1] ?? "";
      expect(actual, `${slug}.md frontmatter glyph`).toBe(glyph);
    }
  });

  it("WEB-CONTENT-002: PostList renders glyph markers, titles, dates and tag lists", () => {
    const postList = read("src/components/PostList.astro");
    const postsIndex = read("src/pages/posts/index.astro");

    expect(postList).toMatch(/import\s+Glyph\s+from/);
    expect(postList).toMatch(/import\s+TagList\s+from/);
    expect(postList).not.toContain("ShapeGlyph");
    expect(postList).toMatch(/<Glyph\s+name="note"/);
    expect(postList).toContain("index-glyph");
    expect(postList).toContain("formatDate");
    expect(postList).toContain('class="index-list"');
    expect(postList).toContain('class="index-row"');
    expect(postList).toContain('class="index-title"');
    expect(postList).toContain('class="index-subtitle"');
    expect(postList).toContain('class="index-meta"');
    expect(postList).toContain("/posts/${post.data.slug}");
    expect(postList).toContain("TagList");
    expect(postList).toContain("limit={5}");
    expect(postList).not.toContain("private");

    expect(postsIndex).toContain('<h1 class="page-title">Posts.</h1>');
    expect(postsIndex).toContain("PostList");
    expect(postsIndex).toContain('page="posts"');
  });

  it("WEB-CONTENT-003: project page uses shared article classes, h1 title and wide screenshot block", () => {
    const projectPage = read("src/pages/projects/[slug].astro");
    const baseLayout = read("src/layouts/BaseLayout.astro");

    expect(projectPage).not.toContain("ShapeGlyph");
    expect(projectPage).not.toContain("<Glyph");
    expect(projectPage).not.toContain("article-glyph");
    expect(projectPage).not.toContain("project.data.glyph");

    const headerIndex = projectPage.indexOf('<header class="article-header"');
    const titleIndex = projectPage.indexOf("article-title");
    expect(headerIndex, "project page has article-header").toBeGreaterThanOrEqual(0);
    expect(titleIndex, "project title appears after article-header").toBeGreaterThan(headerIndex);
    const headerOpenEnd = projectPage.indexOf(">", headerIndex);
    const firstHeadingIndex = projectPage.indexOf("<h1", headerOpenEnd);
    expect(firstHeadingIndex, "article-title is the first heading after the article header opens").toBeGreaterThan(headerOpenEnd);
    const firstHeadingTag = projectPage.slice(firstHeadingIndex, projectPage.indexOf(">", firstHeadingIndex) + 1);
    expect(firstHeadingTag, "the first heading after the article header opens is article-title").toContain('class="article-title"');
    expect(projectPage.slice(headerOpenEnd, firstHeadingIndex)).not.toMatch(/glyph|Glyph|<h1/i);

    expect(projectPage).toContain('class="article project"');
    expect(projectPage).toContain("article-header");
    expect(projectPage).toMatch(/<h1[^>]*class="article-title"/);
    expect(projectPage).toContain("article-subtitle");
    expect(projectPage).toContain("article-meta");
    expect(projectPage).toContain("article-body");
    expect(projectPage).toContain("project-stack");
    expect(projectPage).toContain("project-links");
    expect(projectPage).toContain("project-screenshots");
    expect(projectPage).toContain('target="_blank"');
    expect(projectPage).toContain('rel="noreferrer"');
    expect(projectPage).toContain("<TagList");
    expect(projectPage).toMatch(/<span>\{duration\}<\/span>/);

    expect(baseLayout).toContain("styles/article.css");
    expect(baseLayout).not.toContain("styles/post.css");
    expect(exists("src/styles/post.css")).toBe(false);
  });

  it("WEB-CONTENT-004: post page uses shared article classes, h1 title and time element", () => {
    const postPage = read("src/pages/posts/[slug].astro");
    const articleCss = read("src/styles/article.css");
    const astroConfig = read("astro.config.mjs");

    expect(postPage).toContain('class="article post"');
    expect(postPage).toContain("article-header");
    expect(postPage).toMatch(/<h1[^>]*class="article-title"/);
    expect(postPage).toContain("article-subtitle");
    expect(postPage).toContain("article-meta");
    expect(postPage).toContain("<time datetime=");
    expect(postPage).toContain("article-body");
    expect(postPage).toContain("TagList");

    for (const selector of [
      ".article-body blockquote",
      ".article-body pre",
      ".article-body code",
      ".article-body img",
      ".article-body table",
      ".article-body ul",
      ".article-body ol"
    ]) {
      expect(articleCss, selector).toContain(selector);
    }
    expect(astroConfig).toContain("rehypeShiftHeadings");
  });

  it("WEB-CONTENT-005: tag page renders section labels above matching project and post lists", () => {
    const tagPage = read("src/pages/tags/[tag].astro");

    expect(tagPage).toContain('<h1 class="page-title">#{label}</h1>');
    expect(tagPage).toContain('<h2 class="section-label">Projects</h2>');
    expect(tagPage).toContain('<h2 class="section-label">Writing</h2>');
    expect(tagPage).toContain("ProjectList");
    expect(tagPage).toContain("PostList");
    expect(tagPage).not.toContain('<h3 class="section-label');
  });

  it("WEB-FRAME-006: 404 page renders a giant 404 heading, the lost-page glyph and home link without the old image", () => {
    const notFound = read("src/pages/404.astro");
    const notFoundCss = read("src/styles/not-found.css");

    expect(notFound).toContain('class="not-found"');
    expect(notFound).toContain('<h1 class="page-title">404.</h1>');
    expect(notFound).toMatch(/import\s+Glyph\s+from/);
    expect(notFound).not.toContain("ShapeGlyph");
    expect(notFound).toContain('<Glyph name="lost-page"');
    expect(notFound).toContain('class="not-found-glyph"');
    expect((notFound.match(/<Glyph\b/g) ?? []).length).toBe(1);
    expect(notFound).not.toContain("not-found-shapes");
    expect(notFound).toContain('href="/"');
    expect(notFound).toContain("Back to homepage");
    expect(notFound).toContain("noindex");
    expect(notFound).toContain('page="not-found"');
    expect(notFound).not.toContain("not-found.png");

    expect(exists("src/styles/not-found.css")).toBe(true);
    expect(notFoundCss).toContain(".not-found-glyph");
    expect(notFoundCss).not.toContain(".not-found-shapes");
    expect(notFoundCss).not.toContain("img.not-found");
  });

  it("WEB-CONTENT-006: shared styles set the article measure, display title size and responsive rules", () => {
    const articleCss = read("src/styles/article.css");
    const mainCss = read("src/styles/main.css");
    const linkListCss = read("src/styles/link-list.css");
    const projectCss = read("src/styles/project.css");
    const notFoundCss = read("src/styles/not-found.css");

    expect(articleCss).toContain(".article-body");
    expect(articleCss).toContain("max-width: 68ch");
    expect(articleCss).toContain("font-size: 1.075rem");
    expect(articleCss).toContain(".article-title");
    expect(articleCss).toContain("clamp(");
    expect(articleCss).toContain("var(--font-display)");
    expect(articleCss).toContain("line-height");

    expect(mainCss).toContain(".page-title");
    expect(mainCss).toContain("font-family: var(--font-display)");
    expect(mainCss).toContain("clamp(");
    expect(mainCss).not.toMatch(/main\s*>\s*h2:first-child/);

    expect(linkListCss).toContain(".index-row");
    expect(linkListCss.includes(".index-glyph") || linkListCss.includes(".glyph")).toBe(true);
    expect(linkListCss).not.toContain(".shape-glyph");
    expect(linkListCss).toMatch(/@media\s*\(max-width:\s*640px\)/);

    const indexGlyphRule = linkListCss.match(/\.index-glyph\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(indexGlyphRule, ".index-glyph rule exists").not.toBe("");
    expect(indexGlyphRule, ".index-glyph width is clamp-sized").toMatch(
      /width:\s*clamp\(2\.25rem,\s*3\.5vw,\s*3\.25rem\)/
    );
    expect(indexGlyphRule, ".index-glyph height is clamp-sized").toMatch(
      /height:\s*clamp\(2\.25rem,\s*3\.5vw,\s*3\.25rem\)/
    );
    expect(
      (linkListCss.match(/clamp\(2\.25rem, 3\.5vw, 3\.25rem\)/g) ?? []).length,
      ".index-glyph clamp value appears for both width and height"
    ).toBeGreaterThanOrEqual(2);

    expect(projectCss).toContain(".project-screenshots");
    expect(projectCss).toContain(".project-stack");
    expect(projectCss).not.toContain(".article-glyph");
    expect(articleCss).not.toContain(".article-glyph");
    expect(notFoundCss).toContain(".not-found-glyph");
    expect(notFoundCss).not.toContain(".not-found-shapes");
  });
});
