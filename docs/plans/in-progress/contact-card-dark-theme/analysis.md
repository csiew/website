# Contact card dark theme — Analysis

Date: 2026-12-20

Give the homepage contact card a dark-mode skin using CSS only, with the same generated leather textures, embroidery SVGs and DOM.

## The ask

**Goal.** When the site is in dark theme, the homepage contact card and its six link tiles should look like dark leather instead of a bright tan card on a dark page. The user chose **Option B: CSS-only darkening, no new texture assets**.

**Expected result.**

- In dark theme, the card and tiles use dark leather skin tokens, a translucent dark layer over the existing raster texture, light readable text/title, a visible light focus outline and lighter stitch thread.
- Before JavaScript runs in dark system theme, the same dark styling applies through the existing no-JavaScript fallback.
- Light theme looks and computes exactly as it does today.
- No new WebP files, generator changes, manifest changes, embroidery changes or JavaScript changes.

**What must not change.**

- Light-theme computed styles and tokens for the contact card, tiles, title, links, focus outline, stitches and embroidery.
- The same `/leather-card.webp` and `/leather-tile-2.webp` … `/leather-tile-7.webp` textures stay in use in both themes.
- DOM structure, classes, attributes, six contact links, accessible names, external-link attributes, static no-JS links and stitch geometry.
- Exact embroidery thread palette (`#b69f78`, `#c7b28b`, `#d8c4a1`, `#e9dcc0`, `#f6ebd6`, `#fff9ed`), underlay (`#b39d77`), cast shadow (`#241608`), thread shadow (`#5b4527`), highlight (`#fff7e4`), stitch counts and viewBox geometry.
- Generated assets, generator scripts, `src/lib/craft/textures/leather.ts`, `src/lib/embroidery-stitches.ts`, `Home.astro`, `BaseLayout.astro`, `SiteFooter.astro`, `src/scripts/home-contact.ts`, `src/styles/main.css`, `src/styles/places.css` and `src/styles/stitching.css`.
- Existing requirement behaviour, including theme cycling/persistence and the `themechange` event.

## Why it is needed

The site already switches its page paper and ink tokens between light and dark (`BaseLayout.astro` sets `data-theme` before paint; `src/styles/main.css` inverts paper to `#111` and ink to `#f3efe6`). The contact card, however, is styled with hardcoded warm light-leather values in `src/styles/surfaces.css`, `src/styles/home.css` and the baked WebP textures. In dark theme it stays a bright `#e9cda0`/`#a2693f` card on a near-black page, breaking the dark presentation. Its title (`#56422a`), text (`#211d15`) and focus outline (`#211d15`) are also hardcoded for a light leather surface, so darkening the leather without changing them would leave the heading, text and focus ring hard to see.

Doing nothing leaves the homepage with one large, glaring light surface in dark mode. The fix needs to fit the existing token/theme structure without duplicating generated assets or changing light mode.

## Decisions from the interview

No live interview was held; the user selected Option B and asked for the analysis write-up. These decisions are resolved from that choice, the current code and the site's existing dark palette, and are fixed for the plan below.

- **Darkening technique: reuse the existing sheen overlay** — append a translucent dark layer (`linear-gradient(rgba(18, 11, 7, α), rgba(18, 11, 7, α))`) as the last background layer of the dark `--leather-sheen` token instead of adding new textures, applying `filter` to the piece, or changing `.leather-piece`'s background rule. Why: `.leather-piece::before` already paints `--leather-sheen` above the texture at `z-index: 2` and below the card/tile content at `z-index: 3`/`4`; within a CSS `background-image` stack the first layer paints on top and the last paints at the bottom, so putting the tint last places it directly over the leather texture with the sheen gradients above it. Only the leather darkens, the sheen highlights stay at full strength, light mode is untouched, no new pseudo-element is needed and the existing `.leather-piece` rule stays intact.
- **Dark palette values: fixed tokens in Solution** — follow the warm brown dark surfaces used in `src/styles/places.css` (`rgb(30, 26, 21)` page, `rgb(42, 36, 29)` card paper) and the existing cream ink `#f3efe6`. Why: keeps the card in the site's existing warm dark theme instead of introducing a neutral grey/black skin.
- **Card/background hierarchy** — card darkens to `#3d3226` (alpha `0.80` over its light average) and tiles to `#4c311d` (alpha `0.60`), so tiles read as slightly warmer/lighter chestnut patches on a darker espresso card. Why: mirrors the light-mode patch-on-card hierarchy under inverted paper/ink.
- **Keep the existing embroidery SVG colours** — no changes to `Embroidery.astro`, `palette.ts`, `render.ts`, generated stitch data or palettes. Why: the existing thread tones are light gold/cream (`#e9dcc0` and neighbours) and remain high-contrast on the dark brown surfaces; altering baked SVG presentation attributes would add theme plumbing and regeneration for little benefit. Underlay/shadow visibility will be checked visually during verification.
- **Only `--thread` changes for stitches** — dark overrides live in `home.css` alongside the existing card stitch override; `src/styles/stitching.css` stays unchanged because its hole/shadow/light derivations already work from a lighter thread. Why: the tile default stitch colour is derived from `--patch`, which becomes dark, so it needs an explicit light dark-mode thread; the rest of the stitch layer styling is theme-neutral.
- **Use the existing two-selector dark pattern** — add `:root[data-theme="dark"] …` rules and duplicate the same declarations inside `@media (prefers-color-scheme: dark) { :root:not([data-theme]) … }`, as `src/styles/places.css` does. Why: JavaScript sets `data-theme` before paint, and the media block covers the no-JavaScript case; this matches an existing tested convention and lets the existing light token declarations and exact-string tests stay untouched.
- **Separate requirement for the dark skin** — add `WEB-HOME-006` in the `home-page` area and scope the light-colour wording in `WEB-HOME-005`. Why: the dark variant is a new visitor-facing behaviour with its own assertions, while `WEB-HOME-005` is already a long record for the card's structure and light styling.

## What the project promises today

Read from `docs/requirements/index.md`, `docs/requirements/home-page.md` and `docs/requirements/site-frame.md`.

- **`WEB-FRAME-001`** — shared paper/ink/muted/rule tokens in `src/styles/main.css`, palette, fonts and dark overrides; paper/ink swap to `#111` paper and `#f3efe6` ink in dark theme.
- **`WEB-FRAME-003` / `WEB-FRAME-004`** — footer holds exactly one theme cycle button in Auto → Light → Dark order, updates `data-theme-preference` and `data-theme`, stores `theme` in `localStorage`, dispatches `themechange`, applies before paint, and works with system theme in Auto.
- **`WEB-FRAME-007`** — visible focus outlines, selectable body text and reduced-motion baseline.
- **`WEB-FRAME-011`** — shared craft rendering primitives: `src/styles/surfaces.css` owns `.leather-piece`, `.leather-piece::before`, `.leather-piece--card` and `.leather-piece--tile` skin tokens; shared leather manifest/renderer stay deterministic.
- **`WEB-HOME-005`** — homepage contact card structure, six external links, embroidery renderer/palette/generated stitches, raster `/leather-card.webp` and `/leather-tile-2.webp` … `/leather-tile-7.webp`, `.leather-piece` classes composed by `Home.astro`, and the current light-mode description: natural tan leather dye `#a2693f`, darker rim `#70492a`, shared thread palette, stitch border layers, no-JS links visible.
- **`WEB-PLACES-007`** — the Places area already demonstrates theme handling for paper surfaces, including dark token blocks in `places.css`.

**Gap.** No requirement promises dark-mode styling for the homepage contact card. `WEB-HOME-005` describes only the light tan palette for card/tiles and the shared embroidery palette, so a dark variant needs its own record and wording scope clarification.

## What exists today

### Theme flow

- `src/layouts/BaseLayout.astro` contains an inline head script that resolves `auto`/`light`/`dark` preference, reads `localStorage` key `theme`, sets `document.documentElement.dataset.theme` (`"light"` or `"dark"`) and `dataset.themePreference` before paint, updates on `prefers-color-scheme` changes when preference is `auto`, and dispatches `themechange` from `window.setThemePreference`.
- `src/components/SiteFooter.astro` renders the theme cycle button and calls `window.setThemePreference`.
- `src/styles/main.css` defines `:root` light tokens, `:root[data-theme="dark"]` dark tokens, and `@media (prefers-color-scheme: dark) { :root:not([data-theme]) { … } }` no-JS tokens, including `color-scheme: dark`.
- `src/styles/places.css` shows the project's existing section-level dark pattern: `:root[data-theme="dark"] .places-explorer` at line 72 and the matching `@media (prefers-color-scheme: dark) { :root:not([data-theme]) .places-explorer }` block at lines 118–164, both defining dark surfaces, shadows, sheens and paper texture selection.

### Contact card composition

- `src/components/Home.astro` renders `<section id="contact" class="home-contact-card leather-piece leather-piece--card" … style={cardLeather}>`, an `h2#home-contact-title.home-contact-card-title` reading `Contact`, and a `ul.home-contact-links` of six `<a class="leather-piece leather-piece--tile" …>` where each link contains `StitchBorder`, `ContactIcon` and `StitchedLabel`.
- `cardLeather` / tile styles come from `leatherSurfaceVars` in `src/lib/craft/textures/leather.ts`, which emits inline CSS custom properties (`--leather-texture:url("/leather-card.webp")`, tile URLs, `--leather-pos`, `--tile-tilt`, `--tile-radius`) only; no colour values are inline.
- `src/styles/surfaces.css`:
  - `.leather-piece` sets `background-color: var(--leather-base)`, `background-image: var(--leather-texture, none)`, `background-size: cover`, `background-position: var(--leather-pos, 50% 50%)`, `background-repeat: no-repeat`, radius and `box-shadow: var(--leather-shadow)`.
  - `.leather-piece::before` is an absolute, `inset: 0`, `z-index: 2`, `border-radius: inherit`, pointer-events-none overlay painting `background-image: var(--leather-sheen, none)` and `box-shadow: var(--leather-sheen-inset, none)`.
  - `.leather-piece--card` sets light tokens: `--rim: #c89558`, `--leather-base: #e9cda0`, hand-cut `--leather-radius`, multi-layer `--leather-shadow`, two-layer `--leather-sheen`, and `--leather-sheen-inset`.
  - `.leather-piece--tile` sets `--patch: #a2693f`, `--rim: #70492a`, `--leather-base: var(--patch)`, `--leather-radius: var(--tile-radius, 0.55rem)`, and its own warm `--leather-shadow`, `--leather-sheen` and `--leather-sheen-inset`.
- `src/styles/home.css`:
  - `.home-contact-card` sets `color: #211d15`, rotation `-1.5deg` and layout/typography.
  - `.home-contact-card-title` sets `color: #56422a`, `text-shadow: 0 1px 0 rgba(255, 247, 228, 0.42)`, display font styling and `z-index: 3`.
  - `.home-contact-links a` sets `color: #211d15`, hover sets `color: #211d15` plus `filter: brightness(1.025) saturate(1.02)` and translate, and `:focus-visible` sets `outline: 2px solid #211d15; outline-offset: 2px`.
  - `.home-contact-card > .home-contact-stitch` sets `--thread: color-mix(in srgb, #e9cda0 35%, #5c3f23)` for the card border only. Tile borders use the shared `.stitch-border` default `--thread: color-mix(in srgb, var(--patch, #8a6f4d) 45%, #59422c)`.
  - `.home-contact-icon` and `.home-contact-label` only size and stack the SVGs; the label/icon colours come from SVG.
- `src/styles/stitching.css` derives `--thread-hole`, `--thread-shadow`, `--thread-light` and the eight layer strokes from `--thread`, plus fixed `#fff5df` speckle mix; all are theme-neutral as long as `--thread` has contrast.
- `src/components/Embroidery.astro`, `src/lib/craft/embroidery/palette.ts`, `src/lib/craft/embroidery/render.ts` and generated `src/lib/embroidery-stitches.ts` render all icon/label colours as literal SVG `fill`/`stroke` attributes from the shared warm light thread palette and shadow/underlay constants.
- `src/lib/craft/textures/leather.ts` defines light-only `LEATHER_CARD` (896×896, seed 1, base `#e9cda0`) and `LEATHER_TILES` (six tiles, seeds 2–7, base `#a2693f`, derived from `CONTACT_LINKS`). `scripts/generate-leather-textures.mjs` runs the manifest through `renderLeatherTexture` and writes `public/leather-card.webp` and `public/leather-tile-2.webp` … `public/leather-tile-7.webp`; colours are baked into pixels.
- `src/scripts/home-contact.ts` only measures `[data-stitch]` hosts and writes stitch border paths from `buildStitchBorderPaths`; it has no colour or theme logic.
- `src/components/ProfileCard.astro` / `src/styles/site-chrome.css` also use hardcoded light paper values, but they are out of scope for this ask.

### Tests that lock current behaviour

- `tests/home/home.test.ts` (`WEB-HOME-005`) reads source files and asserts exact light token strings in `.leather-piece--card` / `.leather-piece--tile`, exact `--leather-sheen` gradients, exact `--thread` mix on `.home-contact-card > .home-contact-stitch`, `.home-contact-card` keeps `color: #211d15`, focus rule keeps `outline: 2px solid #211d15`, `surfaces.css` has no `--grain`/`--mottle`/`--creases`/`--sheen` substrings, no brand colours, no `transform: rotate`, home.css has no `--patch:`/`--rim:`/`--leather-texture`, no `.leather-piece` or `.stitch-border` duplicate rules, exact leather manifest/URL expectations, and texture size budgets (`leather-card.webp` < 180,000 bytes, each tile < 35,000 bytes, total < 340,000 bytes).
- `tests/home/home.e2e.ts` (`WEB-HOME-005`) asserts in light mode: tile computed backgroundColor `rgb(162, 105, 63)`, `--patch` `#a2693f`, `--rim` `#70492a`, `--leather-texture`/`backgroundImage` containing `/leather-tile-${index + 2}.webp`, card background containing `/leather-card.webp`, label/icon thread tones from the fixed palette, underlay `rgb(179, 157, 119)`, cast shadow `rgb(36, 22, 8)`, exact stitch/shadow/highlight presence, no `<pattern>`/`clipPath`, and no-JS links visible. It does not currently test dark theme on `/`.
- `tests/rendering/craft-library.test.ts` asserts `LEATHER_CARD`, `LEATHER_TILES` seeds 2–7, base colours, `LEATHER_TEXTURES` set and exact `leatherCardVars()` / `leatherTileVars()` output. It also asserts `surfaces.css` contains no `.home-contact-card`, `stitching.css` defines `.stitch-border`, and `home.css` contains no `.leather-piece` or `.stitch-border` rules while keeping `.home-contact-card > .home-contact-stitch`.
- `tests/requirements/registry.test.ts` enforces that every implemented requirement id has a test title starting with that id, every Code path in a requirement exists, every Tests path exists, and index/area records match.
- `tests/site-chrome.e2e.ts` covers theme cycling/persistence and menubar/paper dark tokens; it does not inspect the contact card.
- Recent commits matter as context: `a542a04` ("Restyle Places page as a paper travel journal") introduced the Places dark token/media pattern and `rgb(30, 26, 21)` / `rgb(42, 36, 29)` values; `7d882fd` and `50fef32` kept the Places dark sheet/popup styling; `adbcc5e` consolidated the craft libraries and the source-scanning CSS tests. Earlier `docs/plans/in-progress/skeuomorphic-rendering-library/analysis.md` explains why the shared leather/stitch/embroidery tests assert exact CSS tokens and file ownership.

## Reference findings

None external. Internal reference:

- `src/styles/places.css` dark blocks (lines 72–164) establish the project convention: duplicate the dark token declarations under `:root[data-theme="dark"] .scope` and `@media (prefers-color-scheme: dark) { :root:not([data-theme]) .scope }`, using warm dark browns (`rgb(30, 26, 21)`, `rgb(42, 36, 29)`, `rgb(37, 32, 25)`), cream-tinted edges/highlights and dark drop shadows.
- `src/styles/main.css` establishes dark ink `rgb(243, 239, 230)` (`#f3efe6`) and the pre-paint `data-theme` / no-JS media split.
- Existing light contact card tokens and tests are the visual contract that must remain unchanged.

## Everything else that must change

| Path | Change | Reason |
|---|---|---|
| `src/styles/surfaces.css` | Add dark token blocks for `.leather-piece--card` and `.leather-piece--tile` under `:root[data-theme="dark"]` and the `:root:not([data-theme])` media fallback; dark `--leather-sheen` ends with the translucent dark tint layer so the sheen gradients paint above it; dark `--leather-base`/`--patch` provide fallback colours while images load. Leave existing light rules byte-for-byte in place before them. | Owns shared leather skin tokens and is the only allowed home for `.leather-piece` rules (`craft-library.test.ts` forbids `.home-contact-card` in this file and forbids `.leather-piece` in `home.css`). |
| `src/styles/home.css` | Add dark overrides for `.home-contact-card` text colour, `.home-contact-card-title` colour/text-shadow, `.home-contact-links a` + `:hover` colour, `a:focus-visible` outline colour, `.home-contact-card > .home-contact-stitch` `--thread`, and `.home-contact-links a > .home-contact-stitch` `--thread`, each under `:root[data-theme="dark"]` and the no-JS media fallback. Keep all light rules first/unchanged and group the new overrides under a dark-theme comment. | Owns contact-card typography, focus styling and card/tile stitch thread customisations; cannot declare `--patch`/`--rim`/`--leather-texture` here because existing tests forbid those in `home.css`. |
| `tests/home/home.test.ts` | Keep existing light assertions unchanged; add `it("WEB-HOME-006: …")` querying the dark selectors explicitly (for example `cssRule(surfacesCss, ':root[data-theme="dark"] .leather-piece--card')`) and asserting both selector forms, exact dark tokens, tint layer order (last in `--leather-sheen`), and dark text/focus/thread rules. | Requirement tests must protect the dark CSS contract; existing `cssRule` helpers continue to return the first (light) rule because dark blocks are appended after them. Requirement registry requires a matching test title. |
| `tests/home/home.e2e.ts` | Keep existing light `WEB-HOME-005` test; add `test("WEB-HOME-006: …")` checking in dark theme: card `backgroundColor` `rgb(61, 50, 38)` and tile `rgb(76, 49, 29)`, tile `--patch` `#4c311d` and `--rim` `#8b6239`, title colour `rgb(230, 200, 147)`, card/link colour `rgb(243, 239, 230)`, unchanged `/leather-card.webp` and `/leather-tile-N.webp` background URLs, lighter stitch `--thread`; then click the footer theme button from Auto to Light and verify `data-theme="light"` restores the light tokens/colours; then a JavaScript-disabled dark-system context verifying the media fallback without `data-theme`. | Covers real computed dark behaviour, explicit-light override, and no-JS fallback, not just source strings. |
| `docs/requirements/home-page.md` | Add `WEB-HOME-006 — Contact card dark theme` with type/status/priority, statement, why, Code (`src/styles/surfaces.css`, `src/styles/home.css`), Tests (`tests/home/home.test.ts`, `tests/home/home.e2e.ts`), Links; update the header Purpose/Covers to mention the dark skin; scope the light tan palette sentence in `WEB-HOME-005` to the light theme and add `WEB-HOME-006` to its related links. | Requirement record for the new behaviour; avoid contradiction with dark tokens. |
| `docs/requirements/index.md` | Add `- WEB-HOME-006 · Contact card dark theme · must do · implemented` under `home-page`; update the `home-page` area Covers text to include the dark-theme contact card skin; add a Links entry (`WEB-HOME-006 related to WEB-FRAME-004, WEB-HOME-005 — …`) and add `WEB-HOME-006` to `WEB-HOME-005`'s related links. | Registry test requires index/area parity and valid links. |
| `docs/plans/in-progress/contact-card-dark-theme/analysis.md` | This analysis file. | Planning output. |
| `src/styles/stitching.css`, `src/lib/craft/textures/leather.ts`, `scripts/generate-leather-textures.mjs`, `src/components/Home.astro`, `src/components/Embroidery.astro`, `src/lib/craft/embroidery/*`, `src/lib/embroidery-stitches.ts`, `src/scripts/home-contact.ts`, `src/layouts/BaseLayout.astro`, `src/components/SiteFooter.astro`, `public/leather-*.webp` | No change. | Option B keeps existing assets, embroidery and theme script; shared stitching derivations already work with a light `--thread`. |
| `tests/rendering/craft-library.test.ts`, `tests/requirements/site-frame.test.ts`, `tests/site-chrome.e2e.ts` | No expected change; use as regression suite. | Only additive CSS tokens/selectors and home-page docs change; manifest/API and theme script are untouched. |

No importers, callers, stubs, config, package files or generated outputs need changes.

## What is missing

Nothing new needs to be created. The existing files and hooks cover the work: `BaseLayout.astro` already publishes `data-theme` pre-paint and updates it on `themechange`/system changes; `main.css` already sets `color-scheme` and dark ink tokens for both selector paths; `surfaces.css` already routes both `background-color` and the `::before` sheen through custom properties; `home.css` already owns contact-card text/focus/stitch overrides; `docs/requirements/` and test suites exist. No new dependencies or assets are needed.

## Requirement changes

- **Add `WEB-HOME-006`** — "Contact card dark theme" — type: `must do` — area: `home-page` — reason: current requirements only define the light tan card; dark mode needs a testable promise. Statement: In dark theme (`:root[data-theme="dark"]` and `@media (prefers-color-scheme: dark)` with `:root:not([data-theme])`), the homepage contact card and six link tiles keep the same DOM and raster leather texture URLs but use dark skin tokens from `src/styles/surfaces.css` overlaid with a translucent dark layer in `--leather-sheen`: card `--leather-base: #3d3226`, `--rim: #9a6f43`, dark `--leather-shadow`/`--leather-sheen`/`--leather-sheen-inset`; tile `--patch: #4c311d`, `--rim: #8b6239`, dark shadow/sheen/inset; `src/styles/home.css` sets light card/link text `#f3efe6`, title `#e6c893` with dark text-shadow, `2px solid #f3efe6` focus outline, card stitch thread `color-mix(in srgb, #f0d7a8 65%, #7d5630)` and tile stitch thread `color-mix(in srgb, #e9cda0 58%, #6b4526)`. Light tokens, texture assets, embroidery colours, generators and scripts stay unchanged. Priority: P1. Code: `src/styles/surfaces.css`, `src/styles/home.css`. Tests: `tests/home/home.test.ts`, `tests/home/home.e2e.ts`. Links: related to `WEB-FRAME-004`, `WEB-HOME-005`.
- **Change `WEB-HOME-005`** — keep structure, embroidery, texture, DOM and light-theme assertions; clarify the natural tan leather dye (`#a2693f`) / rim (`#70492a`) wording applies to the light theme and link to `WEB-HOME-006`; add `WEB-HOME-006` to its related links. Type/status unchanged.
- **Change `docs/requirements/index.md`** — add the `WEB-HOME-006` bullet under `home-page`, mention the dark-theme contact card skin in the `home-page` area Covers text, and add the related-links line/entry. No site-frame requirement changes are needed because the theme cycle/JS contract already exists.
- **New area, split or move:** None. The skin CSS stays in existing `home-page` code files (`surfaces.css` is shared and already listed in home-page/site-frame code maps; no ownership move is needed).

## Solution

### Approach

Extend the existing token/override mechanism only in CSS:

1. **`src/styles/surfaces.css` — dark leather skin tokens.**
   Keep `.leather-piece`, `.leather-piece::before`, `.leather-piece--card` and `.leather-piece--tile` light rules exactly as they are. Append dark override blocks:

   ```css
   :root[data-theme="dark"] .leather-piece--card {
     --rim: #9a6f43;
     --leather-base: #3d3226;
     --leather-shadow:
       inset 1px 1px 0 rgba(255, 232, 199, 0.16),
       inset -2px -2px 2px rgba(0, 0, 0, 0.55),
       inset 0 0 0 1.5px color-mix(in srgb, var(--rim) 58%, #24160c),
       inset 0 0 0 3px color-mix(in srgb, var(--rim) 42%, #5e4326),
       inset 0 0 28px rgba(0, 0, 0, 0.3),
       1px 2px 0 color-mix(in srgb, var(--rim) 40%, #1c1109),
       2px 4px 0 color-mix(in srgb, var(--rim) 26%, #120b06),
       2px 5px 3px rgba(0, 0, 0, 0.5),
       0 10px 18px rgba(0, 0, 0, 0.32),
       0 22px 38px rgba(0, 0, 0, 0.28);
     --leather-sheen:
       radial-gradient(ellipse 68% 56% at 22% 16%, rgba(255, 232, 194, 0.1), rgba(255, 232, 194, 0) 58%),
       linear-gradient(126deg, rgba(255, 232, 194, 0.06) 0%, rgba(255, 232, 194, 0) 32%, rgba(0, 0, 0, 0.14) 62%, rgba(0, 0, 0, 0.32) 100%),
       linear-gradient(rgba(18, 11, 7, 0.8), rgba(18, 11, 7, 0.8));
     --leather-sheen-inset:
       inset 0 0 24px rgba(0, 0, 0, 0.28),
       inset 1px 1px 0 rgba(255, 232, 199, 0.12);
   }

   :root[data-theme="dark"] .leather-piece--tile {
     --patch: #4c311d;
     --rim: #8b6239;
     --leather-shadow:
       inset 1px 1px 0 rgba(255, 232, 199, 0.15),
       inset -2px -2px 2px rgba(0, 0, 0, 0.55),
       inset 0 0 0 1.5px color-mix(in srgb, var(--rim) 58%, #22150b),
       inset 0 0 0 3px color-mix(in srgb, var(--rim) 42%, #5a3f25),
       inset 0 0 18px rgba(0, 0, 0, 0.32),
       0.5px 1px 0 rgba(0, 0, 0, 0.35),
       1px 2px 0 color-mix(in srgb, var(--rim) 40%, #1d120a),
       2px 3px 0 color-mix(in srgb, var(--rim) 26%, #120b06),
       2px 4px 2px rgba(0, 0, 0, 0.5),
       0 1px 1px rgba(0, 0, 0, 0.55),
       0 7px 12px rgba(0, 0, 0, 0.35);
     --leather-sheen:
       radial-gradient(ellipse 72% 58% at 22% 16%, rgba(255, 230, 190, 0.13), rgba(255, 230, 190, 0) 56%),
       linear-gradient(130deg, rgba(255, 230, 190, 0.07) 0%, rgba(255, 230, 190, 0.01) 30%, rgba(0, 0, 0, 0.12) 58%, rgba(0, 0, 0, 0.36) 100%),
       linear-gradient(rgba(18, 11, 7, 0.6), rgba(18, 11, 7, 0.6));
     --leather-sheen-inset:
       inset 0 0 16px rgba(0, 0, 0, 0.32),
       inset 1px 1px 0 rgba(255, 232, 199, 0.14);
   }
   ```

   Repeat both blocks unchanged inside `@media (prefers-color-scheme: dark)` with selectors `:root:not([data-theme]) .leather-piece--card` and `:root:not([data-theme]) .leather-piece--tile`. The tile keeps `--leather-base: var(--patch)` from its light rule, so changing `--patch` also updates its background fallback. Because `.leather-piece::before` paints `--leather-sheen` above the texture and below card/tile content, and the tint layer is last in the `--leather-sheen` stack, the tint sits directly over the leather texture while the two sheen gradients paint above it; existing stitches, icons, labels and title stay undimmed. No base rule, manifest, generator or texture asset changes.

2. **`src/styles/home.css` — dark text, focus and thread colours.**
   Append dark overrides after the existing light rules:

   ```css
   :root[data-theme="dark"] .home-contact-card {
     color: #f3efe6;
   }

   :root[data-theme="dark"] .home-contact-card-title {
     color: #e6c893;
     text-shadow: 0 1px 0 rgba(0, 0, 0, 0.55);
   }

   :root[data-theme="dark"] .home-contact-links a,
   :root[data-theme="dark"] .home-contact-links a:hover {
     color: #f3efe6;
   }

   :root[data-theme="dark"] .home-contact-links a:focus-visible {
     outline: 2px solid #f3efe6;
     outline-offset: 2px;
   }

   :root[data-theme="dark"] .home-contact-card > .home-contact-stitch {
     --thread: color-mix(in srgb, #f0d7a8 65%, #7d5630);
   }

   :root[data-theme="dark"] .home-contact-links a > .home-contact-stitch {
     --thread: color-mix(in srgb, #e9cda0 58%, #6b4526);
   }
   ```

   Repeat each rule inside `@media (prefers-color-scheme: dark)` with `:root:not([data-theme])` instead of `:root[data-theme="dark"]`. No `--patch`/`--rim`/`--leather-texture` properties are declared in `home.css`, and no `.leather-piece` or `.stitch-border` selectors are added there. `src/styles/stitching.css` stays untouched: its derived `--thread-hole`, `--thread-shadow`, `--thread-light` and layer opacities work with the lighter dark-mode `--thread`. Embroidery SVGs stay untouched so their gold/cream thread and palette tests remain valid in both themes.

### Design quality notes

- **DRY.** The dark skin reuses the existing custom-property pipeline (`.leather-piece` background/base/shadow and `.leather-piece::before` sheen/inset tokens) instead of adding a new pseudo-element, a second background rule or new CSS variables. Dark shadow layers reuse `--rim` through `color-mix`, matching the light token recipes. The deliberate duplicated dark declaration blocks are the project's established JS/no-JS selector convention from `places.css`; refactoring the light `home.css` rules into custom properties was rejected because it would rewrite the light declarations and break exact-string contract tests.
- **SOLID.** `surfaces.css` keeps one job: leather material skin tokens for card and tile variants. `home.css` keeps one job: homepage contact-card layout, typography/text/focus styling and contact-specific stitch thread overrides. `stitching.css` and the embroidery renderer stay unaware of the homepage dark variant.
- **KISS.** The change is additive CSS in two already-imported stylesheets, with no new files, assets, JavaScript or generator steps; the simplest hook that darkens only the leather texture is the sheen layer that already exists.
- **Boy Scout.** Group the appended overrides under a short dark-theme comment, fix the stray double blank line after the existing `.home-contact-card > .home-contact-stitch` rule in `home.css`, and leave the touched files clean. No broader light-token refactor is mixed into this change because existing tests pin the light declarations.

### Options rejected

- **Option A: generate dark leather WebP assets** (dark manifest entries, `pnpm generate:leather`, new `--leather-texture` selection). Rejected because the user chose Option B: it doubles leather asset count, touches generator/manifest/public files, requires updating texture budget tests and manifest string tests, and loads more bytes.
- **`filter: brightness()`/`sepia()` on `.leather-piece`** — rejected because filters affect all painted descendants (embroidery SVG, stitches, label text) and create a containing block, so it would darken the thread too and risk geometry/layout side effects.
- **Changing `.leather-piece` to blend a dark `background-color` via `background-blend-mode: multiply`** — rejected because it requires rewriting the shared base rule and light token tests, and blending opaque baked tan textures gives less predictable hue/contrast than a controllable translucent overlay in the existing sheen layer.
- **`light-dark()` CSS colors to avoid duplicate media-query blocks** — rejected because the codebase already uses the explicit `:root[data-theme="dark"]` + media `:root:not([data-theme])` convention in `places.css`/`main.css`, and keeping the light rule declarations unchanged preserves existing exact-string tests.
- **New dark embroidery palette / regenerating stitches** — rejected; the existing light thread tones read clearly on dark leather, while regenerating adds churn and forces exact palette test updates. Underlay/shadow contrast is verified visually; if it ever proves insufficient it would be a separate follow-up.

## Phases and order

Small single-phase change; no multi-phase split is needed.

1. Add dark token blocks in `src/styles/surfaces.css` (tint layer last in each dark `--leather-sheen`), then dark text/focus/thread overrides in `src/styles/home.css` (grouped under a comment, with the stray blank line cleaned up). Leaves the site working in both themes with light mode unchanged and existing tests still passing.
2. Add the `WEB-HOME-006` source test in `tests/home/home.test.ts` (querying the dark selectors explicitly, checking both selector forms, token values and layer order) and computed/no-JS/dark-to-light e2e test in `tests/home/home.e2e.ts` (existing light tests stay in place). Leaves test coverage guarding both selector paths and the actual rendered dark tokens.
3. Add the `WEB-HOME-006` requirement record and index/link updates in `docs/requirements/home-page.md` and `docs/requirements/index.md`; run `pnpm test`, `pnpm test:e2e`, and `pnpm build` (`astro check` + build), plus visual checks in light, dark, auto and no-JS at narrow and desktop widths.

Each step keeps the project building; the requirement registry test requires step 3 to land with the new test title from step 2.

## Risks and edge cases

- **Dark overlay also tints content if placed wrong** — the tint layer lives in `--leather-sheen` painted by `.leather-piece::before` at `z-index: 2`; title/links content sit at `z-index: 3` and stitch borders at `z-index: 4`, so only the texture is darkened. Verified by keeping existing z-index rules intact and checking computed/visual result.
- **Background layer order is reversed easily** — CSS `background-image` lists paint first-on-top; the dark tint must be the **last** layer in `--leather-sheen` so the radial/diagonal sheen gradients paint above it at full strength. Source test asserts the dark sheen layer order.
- **Light mode changes accidentally** — all light token rules and light `home.css` rules remain untouched and before dark blocks; existing `WEB-HOME-005` source and e2e tests stay in place; new selectors only match dark attribute or no-attribute dark media.
- **No-JS dark system** — no JS means no `data-theme` attribute, so every dark declaration is duplicated inside `@media (prefers-color-scheme: dark) { :root:not([data-theme]) … }`; e2e test uses a JavaScript-disabled dark context to prove it. Explicit Light choice while OS is dark keeps `data-theme="light"` and must render light (e2e footer cycle check from Auto to Light while emulating dark system).
- **Existing source tests match CSS by substring** — existing helpers like `cssRule(surfacesCss, ".leather-piece--card")` return the first matching rule (the unchanged light rule) because dark blocks are appended after them; new `WEB-HOME-006` assertions must query dark selectors explicitly (`:root[data-theme="dark"] …` and `:root:not([data-theme]) …` inside media unwrapped text). Preserve forbidden-token rules (no `--patch:`/`--rim:`/`--leather-texture` in home.css; no `.home-contact-card` in surfaces.css; no `.leather-piece`/`.stitch-border` in home.css).
- **Dark texture loses texture detail or looks muddy** — tint alpha `0.8` (card) / `0.6` (tiles) retains part of the texture variation; values live solely in dark `--leather-sheen` tokens so they can be tuned without structural changes. Check grain/creases and rim readability visually in dark mode.
- **Embroidery readability on dark leather** — light thread tones stay as-is; cast shadow/underlay are darker and may be subtle, but thread/underlay contrast should keep logos and labels legible. Visual check in dark mode; do not change generated SVG colours in this work.
- **Stitch contrast on dark tiles** — dark `--patch` would make the default stitch `color-mix` nearly invisible; the explicit dark tile `.home-contact-stitch` `--thread` override fixes it, and the card border gets its own lighter dark override. Check all seven stitch borders visually.
- **Flash of light fallback before textures load** — dark `--leather-base` (`#3d3226`) and `--patch` (`#4c311d`) match the darkened texture averages, preventing a light tan flash while WebP files decode.
- **Requirement registry** — adding `WEB-HOME-006` requires its bullet in `index.md`, matching heading in `home-page.md`, existing Code paths only and a test title starting with `WEB-HOME-006:`; run `pnpm test` to validate.
- **Out of scope** — `ProfileCard` hardcoded light paper styling in `site-chrome.css` remains unchanged; if dark styling is wanted there, it should be a separate ask.
