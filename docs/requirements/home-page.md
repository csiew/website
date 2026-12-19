# Home page

Purpose: Present the homepage as the three-stanza prose introduction with word-adjacent glyphs, a stitched leather contact card and restrained type scale.
Covers: Homepage copy, `Home` component structure, hidden page heading, six word-adjacent pictogram glyphs, the hybrid raster-leather contact card with six machine-embroidered external links and accessible labels, static rendering without shuffle, no-JavaScript behaviour and restrained responsive poster fit.
Does not cover: Global menubar, page band, footer legal/theme controls, shared glyph definitions and routes/metadata (site-frame); project, post and tag pages (content-pages).
Code: src/pages/index.astro, src/components/Home.astro, src/components/Glyph.astro, src/components/ContactIcon.astro, src/components/StitchedLabel.astro, src/components/EmbroideryDefs.astro, src/components/StitchBorder.astro, src/lib/glyphs.ts, src/lib/contact.ts, src/lib/contact-icons.ts, src/lib/embroidery.ts, src/lib/embroidery-stitches.ts, src/lib/leather.ts, src/lib/rng.ts, src/scripts/home-contact.ts, src/styles/home.css, public/leather-card.webp, public/leather-tile-2.webp, public/leather-tile-3.webp, public/leather-tile-4.webp, public/leather-tile-5.webp, public/leather-tile-6.webp, public/leather-tile-7.webp
Depends on: site-frame

## Requirements

### WEB-HOME-001 — Three-stanza prose homepage
- Type: must do · Status: implemented · Priority: P0
- Statement: `/` renders `Home` inside `BaseLayout` with `page="home"` and `flushMain`. The poster has exactly three `.home-stanza` sections using the approved flowing copy, a visually hidden `h1` naming the page, and the contact card section (WEB-HOME-005), and loads one bundled decorative contact-card script module; no About component, outline, giant navigation stanza or shuffle script appears.
- Why: The old homepage blurb and choppy chapter fragments were stale under the global tab menubar; three prose stanzas are easier to read and keep navigation in the menubar.
- Code: src/pages/index.astro, src/components/Home.astro, src/styles/home.css
- Tests: tests/home/home.test.ts, tests/home/home.e2e.ts
- Links: needs WEB-FRAME-002, related to WEB-HOME-005

### WEB-HOME-002 — Word-adjacent glyphs
- Type: must do · Status: implemented · Priority: P0
- Statement: Six inline glyphs are placed immediately before the words they represent, in DOM order: `flinders-street-station` before “Melbourne” (first stanza), `browser-panel` before “browser extensions”, `flask` before “experiment”, `terminal` before “coding”, `penang-island` before “Penang”, and `archive` before “collect”. Each is `aria-hidden="true"`, `focusable="false"`, sits inside a `.home-key` nowrap wrapper as first element child with its target word/phrase so it never orphan-wraps, scales in `em` with poster type, and leaves readable prose unchanged. No `.home-key-start`, no `sun` glyph, and no glyphs are inserted inside words/letters; other words (including second Melbourne and “sunny”) carry no glyph.
- Why: Coloured shapes should describe a key thing in a sentence and act as accents on selected sentences, not interrupt every sentence or imitate Geoform's mid-word geometric confetti.
- Code: src/components/Home.astro, src/components/Glyph.astro, src/lib/glyphs.ts, src/styles/home.css
- Tests: tests/home/home.test.ts, tests/home/home.e2e.ts
- Links: needs WEB-FRAME-009, related to WEB-HOME-004

### WEB-HOME-003 — Static homepage without shuffle
- Type: must do · Status: implemented · Priority: P0
- Statement: The homepage renders glyphs statically with no `home-shapes.ts` script, no `data-shapes` attributes, no random re-deal, no `showShuffle` prop and no shuffle button. `Home.astro` loads one bundled module `src/scripts/home-contact.ts` that only draws decorative SVG stitch and cord paths for the contact card; clicking poster text never changes glyph placement or DOM structure, and the prose, glyphs and contact link labels read the same with JavaScript disabled.
- Why: The user rejected copying Geoform's random shape interaction; glyphs are meaningful content accents rather than a toy, and the contact-card script only decorates the card surface.
- Code: src/components/Home.astro, src/scripts/home-contact.ts, src/layouts/BaseLayout.astro, src/components/SiteFooter.astro
- Tests: tests/home/home.test.ts, tests/home/home.e2e.ts
- Links: related to WEB-FRAME-003

### WEB-HOME-004 — Restrained responsive poster fit
- Type: how well · Status: implemented · Priority: P0
- Statement: At 320, 390, 700, 701, 768, 1024, 1440 and 1920px viewport widths the homepage has no horizontal overflow, no clipped words or glyphs and no `.home-key` extends beyond its stanza; `.home-poster` uses the restrained `--display-size: clamp(1.4rem, 2.5vw, 2.4rem)` at all widths with no `14.2vw` mobile override, line-height at least 1.1, and sits within the centered content column.
- Why: Restrained poster type plus word-adjacent glyphs must stay readable from small phones to wide desktops within the centered column.
- Code: src/styles/home.css, src/components/Home.astro
- Tests: tests/home/home.e2e.ts
- Links: related to WEB-HOME-002, WEB-FRAME-010

### WEB-HOME-005 — Homepage contact card
- Type: must do · Status: implemented · Priority: P0
- Statement: `Home.astro` ends the poster with `section#contact.home-contact-card` labelled by an `h2#home-contact-title` reading `Contact`, rendering all six `CONTACT_LINKS` as external anchors with `target="_blank"`, `rel="noreferrer"` and `aria-label="<title> (external link)"`, each with its matching `ContactIcon`, `StitchedLabel`, `StitchBorder` and `leatherVars` custom properties; the card uses raster `/leather-card.webp` and each tile has its own seeded `/leather-tile-2.webp` to `/leather-tile-7.webp`, generated by `scripts/generate-leather-textures.mjs` and clipped with uneven hand-cut corner radii, slight tilt variation, side-wall thickness, bevels, lighting overlays and contact shadows; all six tiles use the natural tan leather dye (`#a2693f`) with a darker rim (`#70492a`); each logo and label is machine-embroidered from individual stitches generated by `scripts/generate-embroidery.mjs` into `src/lib/embroidery-stitches.ts` rather than a fill pattern, with tatami fills for LinkedIn, GitHub and Bluesky, satin columns for Mastodon, Threads, Instagram and the labels, direction fields that follow contours and letterforms (wave, concentric, radial and boundary-normal), a darker underlay silhouette for pull compensation, per-angle sheen tones from the shared `#e9dcc0` thread palette, thread shadow and highlight layers, and no `<pattern>` fill; JS-disabled users still see all six links. `SiteFooter` does not duplicate these links.
- Why: Contact links belong with the homepage introduction as a tactile piece combining photographic procedural leather surfaces with believable machine embroidery, where stitch type, direction, sheen, underlay and pull compensation follow each logo and letterform individually.
- Code: src/components/Home.astro, src/components/ContactIcon.astro, src/components/StitchedLabel.astro, src/components/EmbroideryDefs.astro, src/components/StitchBorder.astro, src/lib/contact.ts, src/lib/contact-icons.ts, src/lib/embroidery.ts, src/lib/embroidery-stitches.ts, src/lib/leather.ts, src/scripts/home-contact.ts, src/styles/home.css, public/leather-card.webp, public/leather-tile-2.webp, public/leather-tile-3.webp, public/leather-tile-4.webp, public/leather-tile-5.webp, public/leather-tile-6.webp, public/leather-tile-7.webp
- Tests: tests/home/home.test.ts, tests/home/home.e2e.ts
- Links: related to WEB-FRAME-003, WEB-HOME-001
