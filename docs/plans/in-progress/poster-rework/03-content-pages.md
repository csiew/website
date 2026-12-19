# Phase 3 — Content pages and shared article styles

Status: complete
Depends on: Phase 1
Requirements: WEB-FRAME-006, WEB-CONTENT-001, WEB-CONTENT-002, WEB-CONTENT-003, WEB-CONTENT-004, WEB-CONTENT-005, WEB-CONTENT-006

## Why

Geoform has no inner pages, so leaving the current list, post and project pages untouched would make the homepage feel like a skin over an unrelated site. This phase gives the indexes, articles, tag pages and 404 the same flat paper/ink system, display headings, ruled rows and small shape markers below their page-colour bands, while keeping the reading experience quieter and narrower than the homepage.

## Requirements

- Add: WEB-CONTENT-001 — `/projects` renders `h1.page-title` `Projects.` and `ProjectList` with every project sorted newest first, each row showing a deterministic shape marker, title link, subtitle, duration and up to five tags. — must do — content-pages
- Add: WEB-CONTENT-002 — `/posts` renders `h1.page-title` `Posts.` and `PostList` with public posts sorted newest first, each row showing a shape marker, title link, subtitle, formatted date and tags. — must do — content-pages
- Add: WEB-CONTENT-003 — `/projects/<slug>` uses the shared article classes, an `h1` title, duration, stack, tags, safe external website/repository links and existing screenshots. — must do — content-pages
- Add: WEB-CONTENT-004 — `/posts/<slug>` uses the shared article classes, an `h1` title, `<time>` date, tags and styled Markdown content; private posts keep `noindex`. — must do — content-pages
- Add: WEB-CONTENT-005 — `/tags/<tag>` renders `h1.page-title` `#<label>` and `.section-label` headings `Projects` and `Writing` above matching lists from `ProjectList` and `PostList`. — must do — content-pages
- Add: WEB-CONTENT-006 — Inner pages stay free of horizontal overflow at 320, 390, 768 and 1440px; article body text is at least 17px with a 60–72ch measure. — how well — content-pages
- Add: WEB-FRAME-006 — `/404` renders an `h1` `404.`, a small `ShapeGlyph` composition, a short message, a `Back to homepage` link and `noindex`, without `not-found.png`. — must do — site-frame
- New area: `content-pages` — add `docs/requirements/content-pages.md` and its row in `docs/requirements/index.md`.

## Before and after

Before: `/projects`, `/posts` and `/tags/<tag>` use `section.link-list` rows and `h2` page titles. Post and project pages use separate `post.css` / `project.css` header rules with `2.5rem` titles inside a 960px column, and the 404 shows `not-found.png`.

After: index pages have oversized display headings and full-width ruled rows with shape markers on paper beneath the page-colour band. Article pages share `article.css` and a single header/body structure, with large titles, metadata, wide screenshots and a limited reading measure. Tag pages and 404 match the same system.

## Changes, in order

### 1. `src/components/ShapeGlyph.astro` and list components — shared row visual language

Why: the homepage’s flat shapes should reappear at small scale as consistent list markers without shipping image assets.

Sketch:
```
---
import { shapeFor } from "../lib/shapes";
type Props = { index: number; class?: string };
const { index, class: className } = Astro.props;
const { form, ink } = shapeFor(index);
---
<svg class:list={["shape-glyph", className]} viewBox={`0 0 ${form.width} ${form.height}`} aria-hidden="true" focusable="false" style={`--shape-ink:${ink}`}>
  <Fragment set:html={form.mark} />
</svg>
/* link-list.css: .shape-glyph { width: 1.15em; height: 1.15em; fill: var(--shape-ink); flex: 0 0 auto; } */
```
`ProjectList.astro` and `PostList.astro`:
```
<ol class="index-list">
  <li class="index-row">
    <ShapeGlyph index={i} />
    <div class="index-main">
      <h2 class="index-title"><a href={`/projects/${project.data.slug}`}>{project.data.title}</a></h2>
      <p class="index-subtitle">{project.data.subtitle}</p>
      <TagList tags={project.data.tags} ariaLabel={`${project.data.title} tags`} limit={5} />
    </div>
    <span class="index-meta">{durationLabel(project)}</span>
  </li>
</ol>
```
Posts use the same structure with `formatDate(post.data.publishedAt)` in `.index-meta`; `TagList.astro` keeps its existing props and tag logic, only its class styling changes.

Watch out: keep `durationLabel` and sorting in the pages intact; keep `limit={5}` on project tags as today. Rows are not cards: no background, radius, shadow or border box; use top/bottom rules on the list. On mobile, place `.index-meta` below the title block, not in a squeezed right column. Use `shapeFor(i)` so tests can assert deterministic colours.

Also changes: `src/styles/link-list.css` is rewritten for `.index-list`, `.index-row`, `.index-title`, `.index-subtitle`, `.index-meta`, `.tag-list` and `.section-label`.

### 2. Index pages and tag page — page titles and semantic headings

Why: each page should have one real `h1`, and tag pages should reuse the same list components.

Sketch:
```
<!-- src/pages/projects/index.astro -->
<h1 class="page-title">Projects.</h1>
<ProjectList projects={projects} />
<!-- src/pages/posts/index.astro -->
<h1 class="page-title">Posts.</h1>
<PostList posts={posts} />
<!-- src/pages/tags/[tag].astro -->
<h1 class="page-title">#{label}</h1>
{projects.length > 0 && <><h2 class="section-label">Projects</h2><ProjectList projects={projects} /></>}
{posts.length > 0 && <><h2 class="section-label">Writing</h2><PostList posts={posts} /></>}
```
In `main.css` or `link-list.css`:
```
.page-title { font-family: var(--font-display); font-weight: 800; line-height: 0.9;
  letter-spacing: -0.045em; font-size: clamp(3.5rem, 11vw, 11rem); margin: 0 0 clamp(1.25rem, 3vw, 2.5rem); }
```

Watch out: tag `label` comes from `tagLabel(tag)` which normalises to lowercase words; keep current `#label` display. Private-post filtering stays in `posts/index.astro` and `tags/[tag].astro`, not in `PostList.astro`. Replace old `main > h2:first-child` style; pages use `h1.page-title` now. Pages already pass `page="projects"`, `"posts"` or `"tags"` to `BaseLayout` from Phase 1; page content stays on paper below the band.

Also changes: `main.css` can grow `.page-title` and `.section-label` if those belong to the shared frame; keep `.section-label` spacing sane when it follows `.page-title` versus another list.

### 3. `src/styles/article.css`, `post.css`, `project.css` and article pages — shared article template

Why: post and project pages currently duplicate header and body typography; one shared stylesheet makes the design system consistent and removes a near-copy.

Sketch:
```
<!-- posts/[slug].astro and projects/[slug].astro -->
<article class="article post"> <!-- or "article project" -->
  <header class="article-header">
    <h1 class="article-title">{title}</h1>
    <p class="article-subtitle">{subtitle}</p>
    <p class="article-meta">...</p>
    <TagList ... />
  </header>
  <div class="article-body"><Content /></div>
</article>
```
Project pages additionally render `.project-stack`, `.project-links` (external `target="_blank" rel="noreferrer"`) in the header and `.project-screenshots` between header and body. `article.css` owns `.article-title` (`clamp(2.75rem, 7.5vw, 8.5rem)`, line-height `0.94`, weight 800, tracking `-0.04em`), `.article-subtitle` (muted, max 40ch), `.article-meta`, `.article-body` (`max-width: 68ch`, `font-size: 1.075rem`, `line-height: 1.7`) and Markdown elements (p, headings, lists, blockquote, pre/code, img, hr, table, sup, iframe). `project.css` keeps only stack, links, screenshots and project mobile rules.

Watch out: current posts Markdown uses `h2`/`h3` inside body and inline images; current projects use paragraphs and links. Keep `formatDate` and `<time datetime={post.data.publishedAt.toISOString()}>`. External link handling in Markdown comes from the existing `rehypeExternalLinks` config; do not duplicate it in components. Remove old `post.css` import; keep `project.css`; `BaseLayout.astro` imports `article.css`. Use a flat underlined text style for project links, not the old 3px bordered button. Keep screenshot markup and paths unchanged.

Also changes: `src/pages/projects/[slug].astro`, `src/pages/posts/[slug].astro`, `src/styles/project.css`, delete `src/styles/post.css`.

### 4. `src/pages/404.astro` and `src/styles/not-found.css` — poster-style 404

Why: the old 404 image belongs to the previous design; the fallback should look like part of the same site.

Sketch:
```
<BaseLayout title={`Not Found | ${SITE.name}`} description="Page not found" pathname="/404" noindex page="not-found">
  <article class="not-found">
    <h1 class="page-title">404.</h1>
    <div class="not-found-shapes"><ShapeGlyph index={0} /><ShapeGlyph index={1} /><ShapeGlyph index={4} /></div>
    <p>Page not found.</p>
    <a class="text-link" href="/">Back to homepage</a>
  </article>
</BaseLayout>
```

Watch out: keep `noindex`, canonical pathname `/404`, title pattern and the link text `Back to homepage`. The 404 page already passes `page="not-found"` from Phase 1, so it gets the blue band with no active tab. Do not delete `public/not-found.png` in this phase; Phase 4 removes the now-unused asset.

Also changes: `not-found.css` uses `.not-found`, `.not-found-shapes`, `.shape-glyph` sizing; no `img.not-found` rules.

## Decisions already made

- Reuse `article.css` for both posts and projects — why: removes duplicated header/body rules and keeps future typography changes in one place — rests on: current `post.css` and `project.css` duplicate `.post-header`/`.project-header` and body typography — reconsider if: project pages need a fundamentally different layout later.
- Use `h1` on every page and `.page-title` / `.article-title` classes — why: the old design used `h2` page titles, which hurts document outline and SEO; the homepage hidden `h1` is already in Phase 2 — rests on: current index pages use `<h2>Projects</h2>` / `<h2>Posts</h2>` and detail headers use `<h2>` — reconsider if: a global heading style conflict appears.
- Keep tag pages as one page with `Projects` and `Writing` sections — why: existing route and behaviour already work and match the retirement tests; they keep their green no-tab band — rests on: `src/pages/tags/[tag].astro`, `tests/integration/build-and-routes.test.ts` — reconsider if: tags need separate project/post routes.
- Keep dates formatted with existing `formatDate` — why: limits scope to visual rework and avoids changing test expectations unrelated to layout — rests on: `src/lib/site.ts` and index/detail usages — reconsider if: the long “Mon Jun 10 2024” format clashes visually during review.
- Row shape markers are deterministic, not shuffled — why: indexes are reading surfaces, not the playground; repetition would be distracting — rests on: `shapeFor(index)` in `src/lib/shapes.ts` — reconsider if: hover interaction is added later.

## Tests first

- `tests/content/content-pages.test.ts::"WEB-CONTENT-001: ProjectList renders shape markers, titles, durations and tag lists"` — static check; fails before the new row markup.
- `tests/content/content-pages.test.ts::"WEB-CONTENT-002: PostList renders shape markers, titles, dates and tag lists"` — static check; fails before the new row markup.
- `tests/content/content-pages.test.ts::"WEB-CONTENT-003: project page uses shared article classes, h1 title and wide screenshot block"` — fails before `article.css` classes exist.
- `tests/content/content-pages.test.ts::"WEB-CONTENT-004: post page uses shared article classes, h1 title and time element"` — fails before the post page rewrite.
- `tests/content/content-pages.test.ts::"WEB-CONTENT-005: tag page renders section labels above matching project and post lists"` — fails because the tag page still uses `h3.section-label` and no shape rows.
- `tests/content/content-pages.test.ts::"WEB-FRAME-006: 404 page renders a giant 404 heading, shapes and home link without the old image"` — fails before 404 rewrite.
- `tests/content/content-pages.test.ts::"WEB-CONTENT-006: shared styles set the article measure, display title size and responsive rules"` — fails today because no `article.css` / `.page-title` rules exist.
- `tests/content/content-pages.e2e.ts::"WEB-CONTENT-001: projects index lists all ten projects with deterministic shape markers and working links"` — checks row count, markers, links; fails today.
- `tests/content/content-pages.e2e.ts::"WEB-CONTENT-002: posts index excludes the private post and links each public post"` — fails today if old DOM selectors are absent.
- `tests/content/content-pages.e2e.ts::"WEB-CONTENT-003: project detail shows metadata, safe external links and available screenshots"` — fails today.
- `tests/content/content-pages.e2e.ts::"WEB-CONTENT-004: post detail renders readable Markdown and keeps the private post noindex"` — checks h1, body width, code block and `/posts/different-crowds` robots meta; fails today.
- `tests/content/content-pages.e2e.ts::"WEB-CONTENT-005: tag page groups matching projects and posts under their section labels"` — fails today.
- `tests/content/content-pages.e2e.ts::"WEB-CONTENT-006: inner pages keep no horizontal overflow and a readable body column at four widths"` — loops `/projects`, `/posts`, one project, one post, one tag and `/404` at 320, 390, 768 and 1440; fails today.
- `tests/content/content-pages.e2e.ts::"WEB-FRAME-006: unknown URLs show the 404 page with its home link"` — fails today because 404 still renders the old image and no shape markers.

## Risks

- Long project or post titles overflow at 320px — handled by display-size clamp, `overflow-wrap` on titles and the four-width E2E overflow loop.
- Shared article CSS misses a Markdown element (tables, long code lines, images) — handled by explicit element rules and checking existing post content in E2E; `pre` gets `overflow-x: auto`.
- Moving screenshots outside the old `.project-body` changes spacing or breaks links — handled by preserving anchor `href` and image paths, checking with existing project fixtures that have screenshots (`biscuitwm`, `antorca-linux`, `cast`).
- Tag page has a section with no entries — already conditional in `tags/[tag].astro`; keep conditional rendering.
- Removing `post.css` leaves a stale import — handled by updating `BaseLayout.astro` imports in this phase and auditing imports in Phase 4.

## Exit checks

- [x] The tests above pass.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm test:e2e` pass.
- [x] Requirements registry updated with `content-pages` and `WEB-FRAME-006`, all checked.
- [x] Review is clean.
