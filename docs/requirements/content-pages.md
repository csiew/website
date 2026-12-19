# Content pages

Purpose: Present projects, posts and tags as consistent editorial indexes and readable articles below the shared menubar and page-colour bands.
Covers: Projects and posts indexes with purposeful glyphs, project glyph frontmatter, project and post detail pages, tag pages, shared list rows, shared article typography and inner-page responsive readability.
Does not cover: Global menubar, footer, page bands, routes and metadata, shared glyph primitives (site-frame); homepage poster and word-adjacent glyph placement (home-page); places data and interactive map/list exploration (places-page); 404 page (site-frame).
Code: src/pages/projects/index.astro, src/pages/projects/[slug].astro, src/pages/posts/index.astro, src/pages/posts/[slug].astro, src/pages/tags/[tag].astro, src/components/ProjectList.astro, src/components/PostList.astro, src/components/TagList.astro, src/components/Glyph.astro, src/content.config.ts, src/content/projects, src/styles/link-list.css, src/styles/article.css, src/styles/project.css
Depends on: site-frame

## Requirements

### WEB-CONTENT-001 — Projects index
- Type: must do · Status: implemented · Priority: P0
- Statement: `/projects` renders an `h1.page-title` reading `Projects.` and a `ProjectList` containing every project sorted by `duration.start` descending. Each project record carries a `glyph` field validated by the content schema and rendered as one static `Glyph` marker sized with the shared `.index-glyph` size `clamp(2.25rem, 3.5vw, 3.25rem)`: Tab Shelf `browser-panel`, BiscuitWM `windows`, Brioche `blocks`, Cardo `brackets`, Cast `podcast`, Podzol `terminal`, md2magic `markdown`, Antorca Linux `disc`, illume OS `desktop` and TransitSafe `phone`. Each row also shows an `h2` title link to `/projects/<slug>`, subtitle, duration and up to five tag links.
- Why: Project glyphs should describe each project instead of cycling abstract geometric shapes.
- Code: src/pages/projects/index.astro, src/components/ProjectList.astro, src/components/Glyph.astro, src/content.config.ts, src/content/projects, src/styles/link-list.css
- Tests: tests/content/content-pages.test.ts, tests/content/content-pages.e2e.ts
- Links: needs WEB-FRAME-009

### WEB-CONTENT-002 — Posts index
- Type: must do · Status: implemented · Priority: P0
- Statement: `/posts` renders an `h1.page-title` reading `Posts.` and a `PostList` of public posts sorted newest first. Every row starts with one teal `note` `Glyph` (data-glyph="note") followed by an `h2` title link to `/posts/<slug>`, subtitle, formatted date and up to five tag links; private posts are excluded. Project and post rows share the same larger `.index-glyph` size `clamp(2.25rem, 3.5vw, 3.25rem)`, which enlarges the post note glyph along with project glyphs to balance the row scale.
- Why: Writing rows should align with project rows using a single purpose-built note glyph rather than a random geometric marker.
- Code: src/pages/posts/index.astro, src/components/PostList.astro, src/components/Glyph.astro, src/styles/link-list.css
- Tests: tests/content/content-pages.test.ts, tests/content/content-pages.e2e.ts
- Links: needs WEB-FRAME-009

### WEB-CONTENT-003 — Project detail article
- Type: must do · Status: implemented · Priority: P0
- Statement: `/projects/<slug>` uses `article.article.project` with shared `article-header`, `article-title` (`h1`), `article-subtitle`, `article-meta` and `article-body` classes. Its header starts directly with `article-title` (no `Glyph` in the detail header) and shows duration, stack, tags, website/repository links with `target="_blank"` and `rel="noreferrer"`, and existing screenshots in `.project-screenshots`; the article header, screenshots and 68ch body share the centered constrained page column. Its title starts at the same vertical position as post detail titles.
- Why: Project detail pages share the article layout so their titles align with post pages, while project glyphs remain in index rows.
- Code: src/pages/projects/[slug].astro, src/styles/article.css, src/styles/project.css
- Tests: tests/content/content-pages.test.ts, tests/content/content-pages.e2e.ts
- Links: related to WEB-CONTENT-004, WEB-FRAME-010

### WEB-CONTENT-004 — Post detail article
- Type: must do · Status: implemented · Priority: P0
- Statement: `/posts/<slug>` uses `article.article.post` with the shared article classes, an `h1` title, a `<time datetime>` element, tags and styled Markdown content for headings, lists, blockquotes, code blocks, images and tables, with the article header, screenshots and body sharing the centered constrained page column; Markdown body headings are shifted down one level so the article title is the only `h1`. Private posts keep `noindex` and external links keep the existing `rehype-external-links` behaviour.
- Why: Posts are the longest reading surfaces; one shared article template keeps them consistent and readable.
- Code: src/pages/posts/[slug].astro, src/styles/article.css, astro.config.mjs
- Tests: tests/content/content-pages.test.ts, tests/content/content-pages.e2e.ts
- Links: related to WEB-CONTENT-003

### WEB-CONTENT-005 — Tag index
- Type: must do · Status: implemented · Priority: P1
- Statement: `/tags/<tag>` renders an `h1.page-title` reading `#<label>` and `h2.section-label` headings `Projects` and `Writing` above matching `ProjectList` and `PostList` lists. Row titles use `h3.index-title` under those section labels, project rows carry project glyphs, writing rows carry the `note` glyph, tags are normalised through `src/lib/tags.ts`, only matching entries appear and private posts are excluded so private-only tags are not generated.
- Why: Tag pages are reached from both projects and posts and should reuse the same catalogue components and purposeful glyphs without duplicating filtering logic.
- Code: src/pages/tags/[tag].astro, src/styles/link-list.css
- Tests: tests/content/content-pages.test.ts, tests/content/content-pages.e2e.ts
- Links: related to WEB-CONTENT-001, WEB-CONTENT-002

### WEB-CONTENT-006 — Inner-page readability and responsive layout
- Type: how well · Status: implemented · Priority: P0
- Statement: Inner pages stay free of horizontal overflow at 320, 390, 768 and 1440px; index rows and article columns are centered within the constrained `--content-width` column; row glyphs sized 2.25–3.25rem stay inside the viewport without overlap; article body text is at least 17px with a 60–72ch measure; display page titles wrap without clipping; and the page band stays full width.
- Why: Inner pages combine display titles and row glyphs; they must stay calm and readable from phones to desktops.
- Code: src/styles/article.css, src/styles/link-list.css, src/styles/project.css, src/styles/main.css
- Tests: tests/content/content-pages.test.ts, tests/content/content-pages.e2e.ts
- Links: limits WEB-CONTENT-001, WEB-CONTENT-002, WEB-CONTENT-003, WEB-CONTENT-004, WEB-CONTENT-005, related to WEB-FRAME-010
