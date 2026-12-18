# Home page

Purpose: Present the homepage as the three-stanza prose introduction with word-adjacent glyphs and restrained type scale.
Covers: Homepage copy, `Home` component structure, hidden page heading, six word-adjacent pictogram glyphs, static rendering without shuffle, no-JavaScript behaviour and restrained responsive poster fit.
Does not cover: Global menubar, page band, footer contact/theme, shared glyph definitions and routes/metadata (site-frame); project, post and tag pages (content-pages).
Code: src/pages/index.astro, src/components/Home.astro, src/components/Glyph.astro, src/lib/glyphs.ts, src/styles/home.css
Depends on: site-frame

## Requirements

### WEB-HOME-001 — Three-stanza prose homepage
- Type: must do · Status: implemented · Priority: P0
- Statement: `/` renders `Home` inside `BaseLayout` with `page="home"` and `flushMain`. The poster has exactly three `.home-stanza` sections using the approved flowing copy, a visually hidden `h1` naming the page, and no About component, outline, giant navigation stanza, links inside the poster or client script.
- Why: The old homepage blurb and choppy chapter fragments were stale under the global tab menubar; three prose stanzas are easier to read and keep navigation in the menubar.
- Code: src/pages/index.astro, src/components/Home.astro, src/styles/home.css
- Tests: tests/home/home.test.ts, tests/home/home.e2e.ts
- Links: needs WEB-FRAME-002

### WEB-HOME-002 — Word-adjacent glyphs
- Type: must do · Status: implemented · Priority: P0
- Statement: Six inline glyphs are placed immediately before the words they represent, in DOM order: `flinders-street-station` before “Melbourne” (first stanza), `browser-panel` before “browser extensions”, `flask` before “experiment”, `terminal` before “coding”, `penang-island` before “Penang”, and `archive` before “collect”. Each is `aria-hidden="true"`, `focusable="false"`, sits inside a `.home-key` nowrap wrapper as first element child with its target word/phrase so it never orphan-wraps, scales in `em` with poster type, and leaves readable prose unchanged. No `.home-key-start`, no `sun` glyph, and no glyphs are inserted inside words/letters; other words (including second Melbourne and “sunny”) carry no glyph.
- Why: Coloured shapes should describe a key thing in a sentence and act as accents on selected sentences, not interrupt every sentence or imitate Geoform's mid-word geometric confetti.
- Code: src/components/Home.astro, src/components/Glyph.astro, src/lib/glyphs.ts, src/styles/home.css
- Tests: tests/home/home.test.ts, tests/home/home.e2e.ts
- Links: needs WEB-FRAME-009, related to WEB-HOME-004

### WEB-HOME-003 — Static homepage without shuffle
- Type: must do · Status: implemented · Priority: P0
- Statement: The homepage renders glyphs statically with no `home-shapes.ts` script, no `<script>` in `Home.astro`, no `data-shapes` attributes, no random re-deal, no `showShuffle` prop and no footer shuffle button. Clicking poster text never changes glyph placement or DOM structure, and the page reads identically with JavaScript disabled.
- Why: The user rejected copying Geoform's random shape interaction; glyphs are meaningful content accents rather than a toy.
- Code: src/components/Home.astro, src/layouts/BaseLayout.astro, src/components/SiteFooter.astro
- Tests: tests/home/home.test.ts, tests/home/home.e2e.ts
- Links: related to WEB-FRAME-003

### WEB-HOME-004 — Restrained responsive poster fit
- Type: how well · Status: implemented · Priority: P0
- Statement: At 320, 390, 700, 701, 768, 1024, 1440 and 1920px viewport widths the homepage has no horizontal overflow, no clipped words or glyphs and no `.home-key` extends beyond its stanza; `.home-poster` uses the restrained `--display-size: clamp(1.4rem, 2.5vw, 2.4rem)` at all widths with no `14.2vw` mobile override, line-height at least 1.1, and sits within the centered content column.
- Why: Restrained poster type plus word-adjacent glyphs must stay readable from small phones to wide desktops within the centered column.
- Code: src/styles/home.css, src/components/Home.astro
- Tests: tests/home/home.e2e.ts
- Links: related to WEB-HOME-002, WEB-FRAME-010
