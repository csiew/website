# Requirements map

Id prefix: WEB

## What an area means in this project
An area is a visitor-facing part of the static Astro site with one purpose. `site-frame` owns the document shell, centered content column and aligned chrome, theme, global menubar, footer, shared glyph library, shared craft rendering primitives and route contracts shared by every page; `home-page` owns the homepage presentation; `content-pages` owns project, post and tag presentation; `places-page` owns places data and interactive map/list exploration. Astro page files belong to the area that matches their visitor-facing output, while shared layout, chrome, glyph and craft rendering primitives belong to `site-frame`. Four areas cover the static site.

## Areas
| Area | File | Covers | Code folders | Depends on |
|---|---|---|---|---|
| site-frame | site-frame.md | Base layout metadata and document shell, centered content column and aligned chrome, global tab menubar over one compact felt-textured SVG sheet, taped profile photo card, profile photo favicon, page-colour band geometry, footer legal/RSS and theme controls, theme cycle, shared visual tokens and palette, flat pictogram glyph primitives, shared craft rendering primitives for machine embroidery, procedural leather and paper textures, running-stitch borders, menubar sheet geometry and felt definitions, route preservation, focus/selection/reduced-motion baseline and the 404 fallback | src/layouts/BaseLayout.astro, src/components/MenuBar.astro, src/components/ProfileCard.astro, src/components/FeltDefs.astro, src/components/Embroidery.astro, src/components/EmbroideryDefs.astro, src/components/SiteFooter.astro, src/components/Glyph.astro, src/pages/404.astro, src/styles/main.css, src/styles/site-chrome.css, src/styles/not-found.css, src/styles/surfaces.css, src/styles/stitching.css, src/lib/pages.ts, src/lib/glyphs.ts, src/lib/site.ts, src/lib/rng.ts, src/lib/craft/embroidery/types.ts, src/lib/craft/embroidery/palette.ts, src/lib/craft/embroidery/recipes.ts, src/lib/craft/embroidery/artwork.ts, src/lib/craft/embroidery/geometry.ts, src/lib/craft/embroidery/fields.ts, src/lib/craft/embroidery/styles.ts, src/lib/craft/embroidery/digitize.ts, src/lib/craft/embroidery/mask.ts, src/lib/craft/embroidery/render.ts, src/lib/craft/embroidery/index.ts, src/lib/craft/textures/noise.ts, src/lib/craft/textures/leather.ts, src/lib/craft/textures/leather-render.ts, src/lib/craft/textures/paper.ts, src/lib/craft/textures/paper-render.ts, src/lib/craft/textures/index.ts, src/lib/craft/stitching/types.ts, src/lib/craft/stitching/layers.ts, src/lib/craft/stitching/border.ts, src/lib/craft/stitching/index.ts, src/lib/craft/chrome/menubar.ts, src/scripts/menubar.ts, scripts/generate-embroidery.mjs, scripts/generate-leather-textures.mjs, scripts/generate-paper-textures.mjs, scripts/lib/generate-textures.mjs, public/felt-fibres.svg, public/profile-256.jpg, public/profile-512.jpg, public/paper-grain-light.webp, public/paper-grain-dark.webp | None |
| home-page | home-page.md | Homepage three-stanza prose, word-adjacent glyphs, hybrid raster-leather contact card with shared leather surface CSS, shared embroidery, texture and running-stitch libraries, six machine-embroidered external links, dark-theme contact card skin and restrained poster scale | src/pages/index.astro, src/components/Home.astro, src/components/Glyph.astro, src/components/ContactIcon.astro, src/components/StitchedLabel.astro, src/components/Embroidery.astro, src/components/EmbroideryDefs.astro, src/components/StitchBorder.astro, src/lib/glyphs.ts, src/lib/contact.ts, src/lib/contact-icons.ts, src/lib/craft/embroidery/palette.ts, src/lib/craft/embroidery/render.ts, src/lib/craft/embroidery/types.ts, src/lib/craft/embroidery/recipes.ts, src/lib/craft/embroidery/artwork.ts, src/lib/craft/embroidery/geometry.ts, src/lib/craft/embroidery/fields.ts, src/lib/craft/embroidery/styles.ts, src/lib/craft/embroidery/digitize.ts, src/lib/craft/embroidery/mask.ts, src/lib/craft/embroidery/index.ts, src/lib/craft/textures/noise.ts, src/lib/craft/textures/leather.ts, src/lib/craft/textures/leather-render.ts, src/lib/craft/textures/index.ts, src/lib/craft/stitching/types.ts, src/lib/craft/stitching/layers.ts, src/lib/craft/stitching/border.ts, src/lib/craft/stitching/index.ts, src/lib/embroidery-stitches.ts, src/lib/rng.ts, scripts/generate-embroidery.mjs, scripts/generate-leather-textures.mjs, src/scripts/home-contact.ts, src/styles/surfaces.css, src/styles/stitching.css, src/styles/home.css, public/leather-card.webp, public/leather-tile-2.webp, public/leather-tile-3.webp, public/leather-tile-4.webp, public/leather-tile-5.webp, public/leather-tile-6.webp, public/leather-tile-7.webp | site-frame |
| content-pages | content-pages.md | Project, post and tag indexes with purposeful glyphs, centered article pages and shared row/article styles | src/pages/projects/, src/pages/posts/, src/pages/tags/, src/components/ProjectList.astro, src/components/PostList.astro, src/components/TagList.astro, src/components/Glyph.astro, src/content.config.ts, src/content/projects, src/styles/link-list.css, src/styles/article.css, src/styles/project.css | site-frame |
| places-page | places-page.md | Validated places JSON data with record fields, real street addresses, original Google Maps share links, coordinates, categories, canonical Google Maps URLs, ids, tags, optional websites and area slugs, and interactive map/list exploration with mobile paper bottom-sheet layout, snap controls, handle drag and fling, shared paper surfaces, generated paper textures and self-hosted handwriting | src/data/places.json, src/lib/places.ts, src/lib/places-sheet.ts, src/pages/places/, src/components/PlacesExplorer.astro, src/components/PlacesAreaPicker.astro, src/scripts/places.ts, src/scripts/places-sheet.ts, src/styles/places.css, src/styles/surfaces.css, src/lib/craft/textures/paper.ts, src/lib/craft/textures/paper-render.ts, scripts/generate-paper-textures.mjs, public/fonts/nothing-you-could-do.woff2, public/paper-grain-light.webp, public/paper-grain-dark.webp | site-frame |

## Requirements by area
### site-frame (site-frame.md)
- WEB-FRAME-001 · Shared visual tokens and display typography · must do · implemented
- WEB-FRAME-002 · Global tab menubar · must do · implemented
- WEB-FRAME-003 · Shared footer with legal, RSS and theme control · must do · implemented
- WEB-FRAME-004 · Theme cycle and persistence · must do · implemented
- WEB-FRAME-005 · Route, content and SEO preservation · must do · implemented
- WEB-FRAME-006 · 404 page with lost-page glyph · must do · implemented
- WEB-FRAME-007 · Focus, selection and reduced-motion baseline · how well · implemented
- WEB-FRAME-008 · Page colours, SVG felt sheet and tab sizing · must do · implemented
- WEB-FRAME-009 · Shared pictogram glyph library · must do · implemented
- WEB-FRAME-010 · Centered content column and aligned chrome · must do · implemented
- WEB-FRAME-011 · Shared craft rendering primitives · must do · implemented
- WEB-FRAME-012 · Profile photo favicon and metadata · must do · implemented
- WEB-FRAME-013 · Taped profile photo card · must do · implemented

### home-page (home-page.md)
- WEB-HOME-001 · Three-stanza prose homepage · must do · implemented
- WEB-HOME-002 · Word-adjacent glyphs · must do · implemented
- WEB-HOME-003 · Static homepage without shuffle · must do · implemented
- WEB-HOME-004 · Restrained responsive poster fit · how well · implemented
- WEB-HOME-005 · Homepage contact card · must do · implemented
- WEB-HOME-006 · Contact card dark theme · must do · implemented

### content-pages (content-pages.md)
- WEB-CONTENT-001 · Projects index · must do · implemented
- WEB-CONTENT-002 · Posts index · must do · implemented
- WEB-CONTENT-003 · Project detail article · must do · implemented
- WEB-CONTENT-004 · Post detail article · must do · implemented
- WEB-CONTENT-005 · Tag index · must do · implemented
- WEB-CONTENT-006 · Inner-page readability and responsive layout · how well · implemented

### places-page (places-page.md)
- WEB-PLACES-001 · Places JSON data and validation · must do · implemented
- WEB-PLACES-002 · Places page route, shell and static list · must do · implemented
- WEB-PLACES-003 · Searchable, filterable and groupable list · must do · implemented
- WEB-PLACES-004 · OpenStreetMap map, markers and list sync · must do · implemented
- WEB-PLACES-005 · Shareable URL query state · must do · implemented
- WEB-PLACES-006 · Responsive full-bleed layout · must do · implemented
- WEB-PLACES-007 · Progressive enhancement, accessibility and performance · how well · implemented
- WEB-PLACES-008 · Mobile paper bottom-sheet layout and snap controls · must do · implemented
- WEB-PLACES-009 · Sheet handle drag and fling · must do · implemented

## Links
- WEB-FRAME-001 related to WEB-FRAME-008, WEB-FRAME-009 — shared tokens, palette and glyph helper classes.
- WEB-FRAME-002 needs WEB-FRAME-008, related to WEB-PLACES-006 — the menubar tabs rely on page colours and active-tab geometry, and `/places` makes the menubar sticky above the map and mobile sheet.
- WEB-FRAME-003 related to WEB-FRAME-004, WEB-FRAME-010, WEB-HOME-005, WEB-PLACES-006 — footer shares the centered column, contains the theme control, is hidden on mobile `/places` while the sheet is active and does not duplicate homepage contact links.
- WEB-FRAME-004 related to WEB-FRAME-003 — the footer theme control inherits the footer's mobile `/places` sheet hiding exception while preference persistence applies everywhere.
- WEB-FRAME-006 needs WEB-FRAME-009 — the 404 fallback renders the shared lost-page glyph.
- WEB-FRAME-007 limits WEB-FRAME-001, WEB-FRAME-002, WEB-FRAME-003, WEB-FRAME-004, WEB-FRAME-005, WEB-FRAME-006, WEB-FRAME-008, WEB-FRAME-009, WEB-FRAME-010, WEB-HOME-001, WEB-HOME-002, WEB-HOME-003, WEB-HOME-004, WEB-HOME-005, WEB-HOME-006, WEB-CONTENT-001, WEB-CONTENT-002, WEB-CONTENT-003, WEB-CONTENT-004, WEB-CONTENT-005, WEB-CONTENT-006, WEB-PLACES-001, WEB-PLACES-002, WEB-PLACES-003, WEB-PLACES-004, WEB-PLACES-005, WEB-PLACES-006, WEB-PLACES-007, WEB-PLACES-008, WEB-PLACES-009 — focus, selection and reduced-motion rules apply across shared chrome and page content.
- WEB-FRAME-008 needs WEB-FRAME-001, WEB-FRAME-002, related to WEB-FRAME-010 — tab colours and band geometry build on shared tokens and menubar structure and align with the centered chrome.
- WEB-FRAME-009 related to WEB-FRAME-001 — glyph fill and stroke classes consume the palette tokens.
- WEB-FRAME-010 needs WEB-FRAME-001, WEB-FRAME-002, related to WEB-CONTENT-006, WEB-HOME-004, WEB-PLACES-002 — centered content column and aligned chrome use shared tokens and menubar structure and frame the inner pages and homepage, with the full-bleed map stage on `/places` as the documented main exception.
- WEB-FRAME-011 related to WEB-FRAME-001, WEB-FRAME-008, WEB-FRAME-009, WEB-HOME-005 — shared embroidery, texture, running-stitch and menubar primitives back the shared tokens, menubar sheet, glyph-adjacent renderers and homepage contact card.
- WEB-HOME-001 needs WEB-FRAME-002 — the homepage renders under the global menubar with the Home tab active.
- WEB-HOME-002 needs WEB-FRAME-009, related to WEB-HOME-004 — word-adjacent glyphs come from the shared glyph library and must fit narrow viewports.
- WEB-HOME-003 related to WEB-FRAME-003 — no shuffle control or prop appears in the footer or layout.
- WEB-HOME-004 related to WEB-HOME-002, WEB-FRAME-010 — responsive checks cover the word-adjacent glyph spans within the centered content column.
- WEB-HOME-005 related to WEB-HOME-001, WEB-FRAME-003, WEB-HOME-006 — the stitched leather contact card ends the homepage poster while the footer keeps legal, RSS and theme controls.
- WEB-HOME-006 related to WEB-FRAME-004, WEB-HOME-005 — the dark contact-card skin follows the shared theme cycle and complements the light-theme card.
- WEB-CONTENT-001 needs WEB-FRAME-009 — project rows render glyphs from the shared glyph library.
- WEB-CONTENT-002 needs WEB-FRAME-009 — post rows render the shared note glyph.
- WEB-CONTENT-003 related to WEB-CONTENT-004, WEB-FRAME-010 — project detail shares article styles with posts, starts its title directly in the centered column and does not render a detail glyph.
- WEB-CONTENT-004 related to WEB-CONTENT-003 — both use shared article styles.
- WEB-CONTENT-005 related to WEB-CONTENT-001, WEB-CONTENT-002 — tag pages reuse the project and post list components.
- WEB-CONTENT-006 limits WEB-CONTENT-001, WEB-CONTENT-002, WEB-CONTENT-003, WEB-CONTENT-004, WEB-CONTENT-005, related to WEB-FRAME-010 — responsive width, centered column and measure checks apply across all inner content pages.
- WEB-FRAME-012 related to WEB-FRAME-005, WEB-FRAME-013 — the favicon link and social/structured metadata live in the shared layout and homepage props, using the new profile photo assets with the old photo removed.
- WEB-FRAME-013 related to WEB-FRAME-010, WEB-FRAME-012, WEB-HOME-001, WEB-PLACES-002 — the taped profile card anchors outside the centered content column on every desktop page except `/places` (hidden on `/places`) and shows only on the homepage in the narrow gap above the poster.
- WEB-PLACES-001 related to WEB-FRAME-005, WEB-FRAME-007 — places data keeps its own route and SEO contracts and its interactive map and list controls follow the shared focus, selection and reduced-motion baseline.
- WEB-PLACES-002 needs WEB-FRAME-002, WEB-FRAME-008, WEB-FRAME-010, WEB-FRAME-013, related to WEB-PLACES-001 — the places route adds the fourth menubar tab and its page colour, uses the full-bleed main exception without the profile card, and renders the validated places data as a static list before JavaScript runs.
- WEB-PLACES-003 related to WEB-PLACES-001, WEB-PLACES-002 — search, filter and grouping helpers consume validated place data and update the server-rendered list and controls live.
- WEB-PLACES-004 needs WEB-PLACES-001, WEB-PLACES-003, related to WEB-PLACES-002 — the map uses validated coordinates and category/area data, shows only the filtered set with list selection sync, and builds on the server-rendered explorer.
- WEB-PLACES-005 related to WEB-PLACES-003, WEB-PLACES-004 — URL query state mirrors filters, grouping and selection and reveals the selected map marker after load.
- WEB-PLACES-006 needs WEB-FRAME-002, WEB-FRAME-003, WEB-FRAME-010, WEB-FRAME-013, related to WEB-PLACES-002, WEB-PLACES-008 — the full-bleed map stage, sticky menubar and floating mobile sheet sidebar use the shared frame's full-bleed main exception, hide the mobile footer, omit the profile card and lay out the server-rendered list and map.
- WEB-PLACES-007 limits WEB-PLACES-003, WEB-PLACES-004, WEB-PLACES-005, WEB-PLACES-006, WEB-PLACES-008, WEB-PLACES-009, related to WEB-FRAME-007 — progressive enhancement, accessibility, theme, reduced-motion and asset-isolation checks span the list, map, sheet and URL state.
- WEB-PLACES-008 needs WEB-PLACES-006, related to WEB-PLACES-002, WEB-PLACES-004, WEB-PLACES-005, WEB-PLACES-007 — the mobile paper bottom sheet turns the sidebar into a floating card with snap controls, inert focus handling, hidden footer and viewport geometry, while desktop and no-JavaScript layouts stay unchanged.
- WEB-PLACES-009 needs WEB-PLACES-008, related to WEB-PLACES-004 — handle drag, clamping, fling snapping and click suppression feed the same sheet snap model that keeps the map and popup framed.

## Rules that apply everywhere
- No requirement records link to plan files.
- Requirement tests carry the requirement id as the start of the test title.
