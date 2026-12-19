# Site frame

Purpose: Give every page the shared document frame, centered content column and aligned chrome, theme, global menubar, footer, shared glyph library, shared craft rendering primitives and route contracts.
Covers: Base layout metadata and document shell, global tab menubar with compact equal-height tabs over one compact felt-textured SVG sheet, page-colour band geometry, centered content column and aligned chrome, taped profile photo card, footer legal/RSS and theme controls, theme cycle, profile photo favicon, shared visual tokens and palette, flat pictogram glyph primitives, shared craft rendering primitives for machine embroidery, procedural leather and paper textures, running-stitch borders, menubar sheet geometry and felt definitions, route preservation, focus/selection/reduced-motion baseline and the 404 fallback.
Does not cover: Homepage prose, homepage contact card and word-adjacent glyph placement (home-page); project, post and tag presentation (content-pages); places data and interactive map/list exploration (places-page).
Code: src/layouts/BaseLayout.astro, src/components/MenuBar.astro, src/components/ProfileCard.astro, src/components/FeltDefs.astro, src/components/Embroidery.astro, src/components/EmbroideryDefs.astro, src/components/SiteFooter.astro, src/components/Glyph.astro, src/pages/404.astro, src/pages/index.astro, src/styles/main.css, src/styles/site-chrome.css, src/styles/not-found.css, src/styles/surfaces.css, src/styles/stitching.css, src/lib/pages.ts, src/lib/glyphs.ts, src/lib/site.ts, src/lib/rng.ts, src/lib/craft/embroidery/types.ts, src/lib/craft/embroidery/palette.ts, src/lib/craft/embroidery/recipes.ts, src/lib/craft/embroidery/artwork.ts, src/lib/craft/embroidery/geometry.ts, src/lib/craft/embroidery/fields.ts, src/lib/craft/embroidery/styles.ts, src/lib/craft/embroidery/digitize.ts, src/lib/craft/embroidery/mask.ts, src/lib/craft/embroidery/render.ts, src/lib/craft/embroidery/index.ts, src/lib/craft/textures/noise.ts, src/lib/craft/textures/leather.ts, src/lib/craft/textures/leather-render.ts, src/lib/craft/textures/paper.ts, src/lib/craft/textures/paper-render.ts, src/lib/craft/textures/index.ts, src/lib/craft/stitching/types.ts, src/lib/craft/stitching/layers.ts, src/lib/craft/stitching/border.ts, src/lib/craft/stitching/index.ts, src/lib/craft/chrome/menubar.ts, src/scripts/menubar.ts, scripts/generate-embroidery.mjs, scripts/generate-leather-textures.mjs, scripts/generate-paper-textures.mjs, scripts/lib/generate-textures.mjs, public/felt-fibres.svg, public/profile-256.jpg, public/profile-512.jpg, public/paper-grain-light.webp, public/paper-grain-dark.webp
Depends on: None

## Requirements

### WEB-FRAME-001 — Shared visual tokens and display typography
- Type: must do · Status: implemented · Priority: P0
- Statement: `src/styles/main.css` defines paper, ink, muted and rule tokens, eight palette colour tokens (`--palette-*`), light and dark values, font stacks, gutters (`--gutter: clamp(1rem, 4vw, 2rem)`), centered content width (`--content-width: 50rem`), display size (`--display-size: clamp(1.4rem, 2.5vw, 2.4rem)`), tab radii, fillet size and band height. Both the body and display stacks use self-hosted Miranda Sans variable fonts at `/fonts/miranda-sans-var.woff2` (normal) and `/fonts/miranda-sans-var-italic.woff2` (italic), covering weights 400–700; the normal face is preloaded by `BaseLayout.astro`, and the old Inter/Inter Tight font files, faces and preload are removed. Old olive/beige colour values are removed, and glyph fill/stroke helper classes: ink and paper helpers use fixed `#111` and `#fff` for consistent contrast in both themes, while palette helpers consume the palette tokens.
- Why: The poster, tabs, glyphs and inner pages need one flat, high-contrast visual system instead of the old warm editorial palette or duplicated colour literals.
- Code: src/styles/main.css, src/layouts/BaseLayout.astro, public/fonts/miranda-sans-var.woff2, public/fonts/miranda-sans-var-italic.woff2, public/fonts/MirandaSans-OFL.txt
- Tests: tests/requirements/site-frame.test.ts
- Links: related to WEB-FRAME-008, WEB-FRAME-009

### WEB-FRAME-002 — Global tab menubar
- Type: must do · Status: implemented · Priority: P0
- Statement: Every page renders `MenuBar` with `Home`, `Projects`, `Posts` and `Places` links as tabs. The tab for the current page has `aria-current="page"`; `/places` activates the `Places` tab, project and post detail pages activate their parent section tab, while tag and 404 pages have no active tab.
- Why: The user asked for a global menubar styled as page tabs; navigation must be consistent on every page and understandable to assistive technology.
- Code: src/components/MenuBar.astro, src/lib/pages.ts, src/layouts/BaseLayout.astro, src/pages/places/index.astro
- Tests: tests/requirements/site-frame.test.ts, tests/site-chrome.e2e.ts
- Links: needs WEB-FRAME-008

### WEB-FRAME-003 — Shared footer with legal, RSS and theme control
- Type: must do · Status: implemented · Priority: P0
- Statement: Every page renders `SiteFooter` containing copyright text, an RSS link and exactly one theme cycle button. Contact links are not duplicated in the footer (they live in the homepage contact card, WEB-HOME-005), contact is not a menubar tab, and there is no shuffle button or `showShuffle` prop. Footer content shares the centered column defined by WEB-FRAME-010.
- Why: Legal text, RSS and theme control stay available on every page without competing with the page tabs; the contact card lives on the homepage and the random shuffle interaction has been removed.
- Code: src/components/SiteFooter.astro, src/layouts/BaseLayout.astro
- Tests: tests/requirements/site-frame.test.ts, tests/site-chrome.e2e.ts
- Links: related to WEB-FRAME-010, WEB-HOME-005

### WEB-FRAME-004 — Theme cycle and persistence
- Type: must do · Status: implemented · Priority: P0
- Statement: The footer theme button cycles Auto → Light → Dark → Auto in that order, updates `data-theme-preference`, `data-theme`, the visible label and its aria-label, stores the preference under the `localStorage` key `theme`, dispatches `themechange`, and applies before paint. Dark mode inverts paper and ink while page band and tab colours stay vibrant and tab text stays dark.
- Why: The site already offers three theme modes; moving the control must keep its behaviour and make the poster readable in both themes.
- Code: src/components/SiteFooter.astro, src/layouts/BaseLayout.astro
- Tests: tests/requirements/site-frame.test.ts, tests/site-chrome.e2e.ts

### WEB-FRAME-005 — Route, content and SEO preservation
- Type: must do · Status: implemented · Priority: P0
- Statement: Retained routes (`/`, `/posts`, `/projects`, `/places`, detail and tag routes, `/rss.xml`, `/projects.xml`, `/robots.txt`, sitemap and `/404`) keep working with canonical, social, JSON-LD and feed metadata, and build and sitemap checks include `/places`. No `/feed`, `/about`, `/contact` or `/interests` route is emitted, and no outline query/hash state returns.
- Why: The redesign changes presentation, not the site's URLs or discoverability contracts.
- Code: src/layouts/BaseLayout.astro, src/pages, src/pages/places/index.astro, src/lib/site.ts
- Tests: tests/integration/build-and-routes.test.ts, tests/integration/build-and-routes.e2e.ts, tests/route-retirement.test.ts, tests/route-retirement.e2e.ts

### WEB-FRAME-006 — 404 page with lost-page glyph
- Type: must do · Status: implemented · Priority: P1
- Statement: `/404` renders an `h1` reading `404.`, one larger `lost-page` `Glyph`, a short message, a `Back to homepage` link and `noindex`, without using `not-found.png` or a geometric shape composition.
- Why: The fallback should use a meaningful lost-page pictogram instead of the old illustration or abstract shapes.
- Code: src/pages/404.astro, src/components/Glyph.astro, src/styles/not-found.css
- Tests: tests/content/content-pages.test.ts, tests/content/content-pages.e2e.ts
- Links: needs WEB-FRAME-009

### WEB-FRAME-007 — Focus, selection and reduced-motion baseline
- Type: how well · Status: implemented · Priority: P1
- Statement: Menubar tabs, links and buttons show visible `:focus-visible` outlines on every page, body text remains selectable (no `user-select: none` on body), and transitions or animations are removed or shortened under `prefers-reduced-motion: reduce`.
- Why: The Geoform reference disables text selection and uses tiny controls; this personal site should stay readable, copyable and keyboard-friendly.
- Code: src/styles/main.css, src/styles/site-chrome.css
- Tests: tests/requirements/site-frame.test.ts, tests/site-chrome.e2e.ts
- Links: limits WEB-FRAME-001, WEB-FRAME-002, WEB-FRAME-003, WEB-FRAME-004, WEB-FRAME-005, WEB-FRAME-006, WEB-FRAME-008, WEB-FRAME-009, WEB-FRAME-010, WEB-HOME-001, WEB-HOME-002, WEB-HOME-003, WEB-HOME-004, WEB-HOME-005, WEB-CONTENT-001, WEB-CONTENT-002, WEB-CONTENT-003, WEB-CONTENT-004, WEB-CONTENT-005, WEB-CONTENT-006, WEB-PLACES-001, WEB-PLACES-002, WEB-PLACES-003, WEB-PLACES-004, WEB-PLACES-005, WEB-PLACES-006, WEB-PLACES-007

### WEB-FRAME-008 — Page colours, SVG felt sheet and tab sizing
- Type: must do · Status: implemented · Priority: P0
- Statement: `PAGE_META` maps Home to yellow `#f4d23c`, Projects to orange `#f06a2c`, Posts to teal `#43c6ac`, Places to purple `#9c82e0` (`PAGE_META.places = { colour: "#9c82e0", activeTab: "places" }`), Tags to green `#6dbe4e` and 404 to blue `#3ba6dd`; `MENU_TABS` carries the Home, Projects, Posts and Places colours in that order. `MenuBar` draws one compact path-grouped `/felt-fibres.svg` patterned sheet whose clip path, per-tab dye regions, active tab-to-band continuous region and inset stitch paths are measured from the live tab boxes on load and resize; `FeltDefs.astro` renders the felt/texture `<defs>` with default IDs preserved, `src/lib/craft/chrome/menubar.ts` holds the pure menubar sheet geometry, clip, dye and stitch paths (`buildMenubarSheetGeometry`) and shared dashed stitch descriptors (`MENUBAR_STITCH_LAYERS`), `src/scripts/menubar.ts` is the DOM measurement/apply binder and publishes the measured `--menubar-height` custom property on `document.documentElement` during the same build pass on load, resize and font readiness, and `MenuBar.astro` renders declarative markup and loops and loads the bundled script; the sheet is only shown after those paths are built (`header.menubar[data-menubar-ready]`). Each tab always shows its own page colour, all four tabs share the same height and padding and fit at 320px and 390px without horizontal overflow, the gap between tabs is compact while clearing the active fillet, and the active tab merges into a full-width band of the same colour without becoming taller or gaining extra spacing. Without JavaScript, before the paths are built, or if the script fails, the sheet stays hidden and CSS tab and band backgrounds keep the same colours.
- Why: The user approved the stitched felt sheet, tab shape and page colours but wants them as one die-cut textured piece with compact spacing, roomier inner padding, accurate no-JS fallback and no larger active tab.
- Code: src/lib/pages.ts, src/components/MenuBar.astro, src/components/FeltDefs.astro, src/styles/site-chrome.css, src/styles/main.css, src/lib/craft/chrome/menubar.ts, src/scripts/menubar.ts, public/felt-fibres.svg
- Tests: tests/requirements/site-frame.test.ts, tests/site-chrome.e2e.ts
- Links: needs WEB-FRAME-001, WEB-FRAME-002, related to WEB-FRAME-010

### WEB-FRAME-009 — Shared pictogram glyph library
- Type: must do · Status: implemented · Priority: P0
- Statement: `src/lib/glyphs.ts` defines named flat SVG pictograms (`browser-panel`, `flask`, `terminal`, `archive`, `flinders-street-station`, `penang-island`, `malaysia-flag`, `australia-flag`, `penang-tree`, `windows`, `blocks`, `brackets`, `podcast`, `markdown`, `disc`, `desktop`, `phone`, `note`, `lost-page`) on a 24×24 viewBox, and `Glyph.astro` renders `<svg class="glyph" data-glyph="<name>" viewBox="0 0 24 24" aria-hidden="true" focusable="false">` using helper classes, with fixed `#111`/`#fff` ink and paper helpers and palette-token helper classes. `malaysia-flag` is a flat national flag of Malaysia with stripes, a canton and a crescent and star; `australia-flag` is a flat national flag of Australia with the Union Jack, Commonwealth Star and Southern Cross; `penang-tree` is a flat green betel-nut palm tree based on the Penang flag; `penang-island` is the island silhouette only, with no wave or extra elements; and `flinders-street-station` is a flat facade pictogram based on the main Flinders/Swanston Street facade (green dome, side domes, pediment clock, arch entrance and right clock tower). The old geometric `ShapeGlyph.astro` and `src/lib/shapes.ts` are removed.
- Why: The site needs a consistent, purposeful object-glyph language instead of random geometric shapes repeated across pages.
- Code: src/lib/glyphs.ts, src/components/Glyph.astro, src/styles/main.css
- Tests: tests/requirements/site-frame.test.ts
- Links: related to WEB-FRAME-001

### WEB-FRAME-010 — Centered content column and aligned chrome
- Type: must do · Status: implemented · Priority: P0
- Statement: `main`, `nav.menubar-tabs` and `.site-footer` are constrained to the same centered `--content-width: 50rem` outer column with responsive gutters `--gutter: clamp(1rem, 4vw, 2rem)`; full-width backgrounds and `.menubar-band` stay full bleed; the first menubar tab body left aligns with page content left (`.page-title`, article header/body, or `.home-poster` inner text); index rows and article columns are centered rather than full-bleed or left-pinned; footer content shares the centered column. Base `main` remains centered and unpositioned; the exception is `/places`, where the map stage is full-bleed inside `main` via `main.main--full-bleed` (width 100%, padding 0) while the menubar tabs and footer remain in the centered `50rem` column.
- Why: The user found full-bleed indexes and left-pinned article columns awkward and asked for constrained, centered content and navbar tabs aligned to it.
- Code: src/styles/main.css, src/styles/site-chrome.css, src/components/MenuBar.astro, src/layouts/BaseLayout.astro, src/pages/places/index.astro, src/styles/places.css
- Tests: tests/requirements/site-frame.test.ts, tests/site-chrome.e2e.ts
- Links: needs WEB-FRAME-001, WEB-FRAME-002, related to WEB-CONTENT-006, WEB-HOME-004

### WEB-FRAME-011 — Shared craft rendering primitives
- Type: must do · Status: implemented · Priority: P0
- Statement: `src/lib/craft/` provides one shared library per medium: embroidery (`src/lib/craft/embroidery/palette.ts`, `types.ts`, `recipes.ts`, `artwork.ts`, `geometry.ts`, `fields.ts`, `styles.ts`, `digitize.ts`, `mask.ts`, `render.ts`, `index.ts`) with typed artwork and recipes, direction-field and stitch-style registries, pure digitizer, mask builder and layer spec used by `src/components/Embroidery.astro` and thin `src/components/ContactIcon.astro`/`StitchedLabel.astro`; textures (`src/lib/craft/textures/noise.ts`, `leather.ts`, `leather-render.ts`, `paper.ts`, `paper-render.ts`, `index.ts`) with shared noise/Worley and periodic tileable noise helpers, leather manifest derived from `CONTACT_LINKS`, deterministic paper light/dark paper-grain manifest and CSS variable helpers, pure pixel renderers and CSS variable helpers consumed by the thin texture runners, `src/components/Home.astro`, `PlacesExplorer.astro`, `src/styles/surfaces.css` and `src/styles/places.css`; stitching (`src/lib/craft/stitching/types.ts`, `layers.ts`, `border.ts`, `index.ts`) with the 8-layer contract and border builder used by `src/components/StitchBorder.astro` and `src/scripts/home-contact.ts`; `src/lib/craft/chrome/menubar.ts` holds pure sheet geometry and dashed stitch descriptors used by `src/components/MenuBar.astro` and `src/scripts/menubar.ts`, and `src/components/FeltDefs.astro` holds the felt defs. All generators (`scripts/generate-embroidery.mjs`, `scripts/generate-leather-textures.mjs`, `scripts/generate-paper-textures.mjs`) are thin Node runners over the library, its single `createRng` (`src/lib/rng.ts`), and one shared texture encoder/writer (`scripts/lib/generate-textures.mjs`) that holds the only sharp WebP encoding path, with no regex source scraping and no duplicated layer stacks, palettes, label layout, noise or texture recipes; generated stitch data and texture bytes stay deterministic and all DOM, accessibility, no-JS and budget contracts remain unchanged.
- Why: Shared embroidery, texture, running-stitch and menubar rendering primitives let every tactile element compose typed recipes and shared renderers or skins instead of copying layer stacks, geometry scripts, palettes and CSS.
- Code: src/lib/craft/embroidery/types.ts, src/lib/craft/embroidery/palette.ts, src/lib/craft/embroidery/recipes.ts, src/lib/craft/embroidery/artwork.ts, src/lib/craft/embroidery/geometry.ts, src/lib/craft/embroidery/fields.ts, src/lib/craft/embroidery/styles.ts, src/lib/craft/embroidery/digitize.ts, src/lib/craft/embroidery/mask.ts, src/lib/craft/embroidery/render.ts, src/lib/craft/embroidery/index.ts, src/lib/craft/textures/noise.ts, src/lib/craft/textures/leather.ts, src/lib/craft/textures/leather-render.ts, src/lib/craft/textures/paper.ts, src/lib/craft/textures/paper-render.ts, src/lib/craft/textures/index.ts, src/lib/craft/stitching/types.ts, src/lib/craft/stitching/layers.ts, src/lib/craft/stitching/border.ts, src/lib/craft/stitching/index.ts, src/lib/craft/chrome/menubar.ts, src/components/Embroidery.astro, src/components/FeltDefs.astro, src/components/EmbroideryDefs.astro, src/components/ContactIcon.astro, src/components/StitchedLabel.astro, src/components/StitchBorder.astro, src/components/MenuBar.astro, src/scripts/home-contact.ts, src/scripts/menubar.ts, src/styles/surfaces.css, src/styles/stitching.css, scripts/lib/generate-textures.mjs, scripts/generate-embroidery.mjs, scripts/generate-leather-textures.mjs, scripts/generate-paper-textures.mjs, src/lib/rng.ts, src/lib/embroidery-stitches.ts, src/lib/contact-icons.ts, src/lib/contact.ts
- Tests: tests/rendering/craft-library.test.ts, tests/requirements/site-frame.test.ts, tests/home/home.test.ts
- Links: related to WEB-FRAME-001, WEB-FRAME-008, WEB-FRAME-009, WEB-HOME-005, WEB-PLACES-002

### WEB-FRAME-012 — Profile photo favicon and metadata
- Type: must do · Status: implemented · Priority: P1
- Statement: `BaseLayout.astro` links `/profile-256.jpg` as the site favicon on every page with `rel="icon"`, `type="image/jpeg"`, `sizes="256x256"` and `href="/profile-256.jpg"`; the previous `/profile.jpg` favicon link is removed. `src/pages/index.astro` uses `/profile-512.jpg` for its social image prop and Person structured-data image, and `public/profile.jpg` is deleted so no source or metadata references the old photo; `public/profile-256.jpg` (256×256) and `public/profile-512.jpg` (512×512) are the only profile photo assets.
- Why: The new 256×256 portrait should be the browser icon on every route, the 512×512 portrait should back social metadata, and the obsolete old portrait should stop shipping.
- Code: src/layouts/BaseLayout.astro, src/pages/index.astro, public/profile-256.jpg, public/profile-512.jpg
- Tests: tests/requirements/site-frame.test.ts, tests/site-chrome.e2e.ts
- Links: related to WEB-FRAME-005, WEB-FRAME-013

### WEB-FRAME-013 — Taped profile photo card
- Type: must do · Status: implemented · Priority: P1
- Statement: `BaseLayout.astro` renders `ProfileCard` between `MenuBar` and `main` on every route except `/places`, where it is skipped at all widths: a taped paper photo card using `/profile-512.jpg` at intrinsic 512×512 with `alt="Clarence Siew"`, `draggable="false"`, `user-select: none` and `-webkit-user-drag: none` on the card and photo, and an `aria-hidden="true"` translucent tape strip across its top edge. At viewports `min-width: 64rem` (desktop/wide), the card displays on every page except `/places`, absolutely positioned relative to the initial containing block at `top: 0.85rem` to the left of the centered `--content-width` boundary (`right: calc(50% + var(--content-width) / 2 + 0.75rem)`) with width `min(8.75rem, calc(50% - var(--content-width) / 2 - 1.25rem))` scaled to fit narrower left margins, taped onto the navbar surface and overlapping the navbar and page content vertically while staying inside the viewport and clear of the text column. `main` stays unpositioned so its background does not cover the menubar sheet's drop shadow at the content boundary. Below `64rem` (mobile/narrow), the card displays only when `page` is `home` via `profile-card--flow`, in normal flow as a larger centered card (`width: clamp(9.5rem, 48vw, 12rem)`) in the paper gap between the menubar and `.home-poster` with `margin: 2.5rem auto 1rem` so the tape and card clear the navbar's drop shadow and leave generous space above the poster copy; on all other pages it is `display: none`, and `/places` renders no card at any width. No horizontal overflow appears from 320px upward.
- Why: The taped portrait should feel like part of the shared desktop navbar chrome across the whole site, while narrow screens keep navigation unobstructed and show it only above the homepage bio; keeping the card outside `main` prevents clipping seams in its or the menubar's shadows.
- Code: src/components/ProfileCard.astro, src/layouts/BaseLayout.astro, src/styles/site-chrome.css, src/styles/main.css, public/profile-512.jpg
- Tests: tests/requirements/site-frame.test.ts, tests/site-chrome.e2e.ts
- Links: related to WEB-FRAME-010, WEB-FRAME-012, WEB-HOME-001
