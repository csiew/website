# Contact card dark theme — plan

Status: complete
Depends on: none
Requirements: add `WEB-HOME-006`; change `WEB-HOME-005`

## Why
The homepage contact card stays light tan in dark theme because its leather skin tokens (`--rim`, `--leather-base`, `--patch`, `--leather-sheen`, `--leather-shadow`, `--leather-sheen-inset`) and its text/focus colours are hardcoded for a light leather surface. On the dark `#111` page it becomes a glaring bright card, and its dark title (`#56422a`), text (`#211d15`) and focus outline (`#211d15`) only work while the leather stays pale. This plan adds a CSS-only dark skin that reuses the existing raster textures, embroidery SVGs and theme selectors without changing light mode, assets, generators or JavaScript.

## Requirements
- Add: `WEB-HOME-006` — Contact card dark theme — must do — `home-page` — In dark theme (`:root[data-theme="dark"]` and the `@media (prefers-color-scheme: dark)` `:root:not([data-theme])` fallback), the homepage contact card and six link tiles keep the same DOM and `/leather-card.webp` / `/leather-tile-2.webp` … `/leather-tile-7.webp` textures but use dark skin tokens in `src/styles/surfaces.css` (card `--leather-base: #3d3226`, `--rim: #9a6f43`, dark `--leather-shadow`, `--leather-sheen` with translucent dark tint last, `--leather-sheen-inset`; tile `--patch: #4c311d`, `--rim: #8b6239`, dark `--leather-shadow`, `--leather-sheen` with translucent dark tint last, `--leather-sheen-inset`; card tint alpha `0.8`, tile tint alpha `0.6`) and dark card/link text `#f3efe6`, title `#e6c893` with dark text-shadow, `2px solid #f3efe6` focus outline and lighter stitch thread in `src/styles/home.css` (card `color-mix(in srgb, #f0d7a8 65%, #7d5630)`; tile `color-mix(in srgb, #e9cda0 58%, #6b4526)`). Light tokens, texture assets, embroidery colours, generators and scripts stay unchanged.
- Change: `WEB-HOME-005` — from light-only wording ("all six tiles use the natural tan leather dye (`#a2693f`) with a darker rim (`#70492a`)") to light-theme-scoped wording that refers to `WEB-HOME-006` for the dark skin; add `WEB-HOME-006` to its Links. Update `docs/requirements/index.md` (bullet under `home-page`, area Covers text, related link lines) and the Purpose and Covers lines of `docs/requirements/home-page.md`.
- Drop: none.
- New area, split or move: None.

## Before and after
Before: in dark theme the page paper and ink invert, but `.home-contact-card`, `.home-contact-links a` and the `.leather-piece--card` / `.leather-piece--tile` skin tokens stay at their light values, so the card remains `#e9cda0` with `#a2693f` tiles and dark title/focus colours.

After: with either the pre-paint `data-theme="dark"` attribute or the no-JS dark media fallback, the card renders as dark espresso leather (`#3d3226` base under the tinted `/leather-card.webp`), tiles as darker chestnut patches (`#4c311d` base under tinted `/leather-tile-N.webp`), the title and links are light warm cream/gold, the focus outline is cream, and the seven stitch borders use lighter golden thread. Light theme, no-JS light mode, explicit Light preference under a dark OS, textures, embroidery, JS and DOM compute exactly as before.

## Changes, in order

### 1. `src/styles/surfaces.css` — append dark leather skin tokens
Why: `.leather-piece` and `.leather-piece::before` already read `--leather-base`, `--leather-shadow`, `--leather-sheen` and `--leather-sheen-inset` from CSS custom properties, and `::before` paints at `z-index: 2` below the card/tile content at `z-index: 3`/`4`. Overriding those properties in dark selectors and adding a dark tint as the last layer of `--leather-sheen` darkens only the raster leather while leaving the sheen gradients, stitches, icons, labels and title untouched.

Sketch:
```css
/* Light rules above stay byte-for-byte unchanged; dark blocks are appended after them. */
:root[data-theme="dark"] .leather-piece--card {
  --rim: #9a6f43;
  --leather-base: #3d3226;
  --leather-shadow: /* ten dark layers, rim reused via color-mix(var(--rim) ...) */;
  --leather-sheen:
    radial-gradient(/* highlight */),
    linear-gradient(/* 126deg diagonal sheen */),
    linear-gradient(rgba(18, 11, 7, 0.8), rgba(18, 11, 7, 0.8)); /* tint LAST */
  --leather-sheen-inset: /* inset 0 0 24px rgba(0, 0, 0, 0.28), inset 1px 1px 0 rgba(255, 232, 199, 0.12) */;
}
:root[data-theme="dark"] .leather-piece--tile {
  --patch: #4c311d;
  --rim: #8b6239;
  --leather-shadow: /* eleven dark layers, rim reused via color-mix(var(--rim) ...) */;
  --leather-sheen: radial-gradient(...), linear-gradient(...),
    linear-gradient(rgba(18, 11, 7, 0.6), rgba(18, 11, 7, 0.6)); /* tint LAST */
  --leather-sheen-inset: /* inset 0 0 16px rgba(0, 0, 0, 0.32), inset 1px 1px 0 rgba(255, 232, 199, 0.14) */;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .leather-piece--card { /* identical declarations */ }
  :root:not([data-theme]) .leather-piece--tile { /* identical declarations */ }
}
```

Exact dark token values to implement:
- Card `--leather-shadow`: `inset 1px 1px 0 rgba(255, 232, 199, 0.16)`, `inset -2px -2px 2px rgba(0, 0, 0, 0.55)`, `inset 0 0 0 1.5px color-mix(in srgb, var(--rim) 58%, #24160c)`, `inset 0 0 0 3px color-mix(in srgb, var(--rim) 42%, #5e4326)`, `inset 0 0 28px rgba(0, 0, 0, 0.3)`, `1px 2px 0 color-mix(in srgb, var(--rim) 40%, #1c1109)`, `2px 4px 0 color-mix(in srgb, var(--rim) 26%, #120b06)`, `2px 5px 3px rgba(0, 0, 0, 0.5)`, `0 10px 18px rgba(0, 0, 0, 0.32)`, `0 22px 38px rgba(0, 0, 0, 0.28)`.
- Card `--leather-sheen`: `radial-gradient(ellipse 68% 56% at 22% 16%, rgba(255, 232, 194, 0.1), rgba(255, 232, 194, 0) 58%)`, `linear-gradient(126deg, rgba(255, 232, 194, 0.06) 0%, rgba(255, 232, 194, 0) 32%, rgba(0, 0, 0, 0.14) 62%, rgba(0, 0, 0, 0.32) 100%)`, `linear-gradient(rgba(18, 11, 7, 0.8), rgba(18, 11, 7, 0.8))`.
- Tile `--leather-shadow`: `inset 1px 1px 0 rgba(255, 232, 199, 0.15)`, `inset -2px -2px 2px rgba(0, 0, 0, 0.55)`, `inset 0 0 0 1.5px color-mix(in srgb, var(--rim) 58%, #22150b)`, `inset 0 0 0 3px color-mix(in srgb, var(--rim) 42%, #5a3f25)`, `inset 0 0 18px rgba(0, 0, 0, 0.32)`, `0.5px 1px 0 rgba(0, 0, 0, 0.35)`, `1px 2px 0 color-mix(in srgb, var(--rim) 40%, #1d120a)`, `2px 3px 0 color-mix(in srgb, var(--rim) 26%, #120b06)`, `2px 4px 2px rgba(0, 0, 0, 0.5)`, `0 1px 1px rgba(0, 0, 0, 0.55)`, `0 7px 12px rgba(0, 0, 0, 0.35)`.
- Tile `--leather-sheen`: `radial-gradient(ellipse 72% 58% at 22% 16%, rgba(255, 230, 190, 0.13), rgba(255, 230, 190, 0) 56%)`, `linear-gradient(130deg, rgba(255, 230, 190, 0.07) 0%, rgba(255, 230, 190, 0.01) 30%, rgba(0, 0, 0, 0.12) 58%, rgba(0, 0, 0, 0.36) 100%)`, `linear-gradient(rgba(18, 11, 7, 0.6), rgba(18, 11, 7, 0.6))`.

Watch out: CSS `background-image` lists paint the **first** layer on top, so the tint must be the **last** layer of `--leather-sheen` to sit directly over the texture with the radial/diagonal gradients above it. The tile keeps `--leather-base: var(--patch)` from its light rule, so overriding `--patch` also updates its fallback `background-color`. Do not touch `.leather-piece` or `.leather-piece::before` base rules. Do not add `.home-contact-card`, `--grain`, `--mottle`, `--creases`, `--sheen` substrings, `transform: rotate` or brand hexes in `surfaces.css` (existing `home.test.ts` / `craft-library.test.ts` reject them). Keep all light rules before the appended blocks so existing `cssRule` calls still return the light rules.

Also changes: none; this step only edits `src/styles/surfaces.css`.

### 2. `src/styles/home.css` — dark card text, title, focus and stitch thread overrides
Why: the leather tokens live in `surfaces.css`, while homepage-specific text colours, title styling, focus outline and contact-card stitch thread overrides already live in `home.css`. Overriding them under the same two dark selectors makes the darkened leather readable without touching light rules or shared `stitching.css`.

Sketch:
```css
/* Appended after the light rules, grouped under a dark-theme comment. */
:root[data-theme="dark"] .home-contact-card { color: #f3efe6; }
:root[data-theme="dark"] .home-contact-card-title {
  color: #e6c893;
  text-shadow: 0 1px 0 rgba(0, 0, 0, 0.55);
}
:root[data-theme="dark"] .home-contact-links a,
:root[data-theme="dark"] .home-contact-links a:hover { color: #f3efe6; }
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
@media (prefers-color-scheme: dark) {
  /* Same six rules with :root:not([data-theme]) instead of :root[data-theme="dark"]. */
}
```

Watch out: dark tile `--patch: #4c311d` would make the default `.stitch-border` mix (`color-mix(in srgb, var(--patch, #8a6f4d) 45%, #59422c)`) nearly invisible; the explicit `.home-contact-links a > .home-contact-stitch` override fixes tile borders, while `.home-contact-card > .home-contact-stitch` already is the card border override. Do not declare `--patch`, `--rim`, `--leather-texture`, `--thread-hole`, `--thread-shadow`, `--thread-light` or `--sheen` in `home.css`; do not add `.leather-piece` or `.stitch-border` selectors there (`home.test.ts` / `craft-library.test.ts` reject them). Keep light rules first and unchanged; the existing `.home-contact-links a:hover` rule sets `color: #211d15`, so include the dark `:hover` selector. While in `home.css`, remove the stray double blank line after `.home-contact-card > .home-contact-stitch` as a small cleanup. `src/styles/stitching.css`, `Embroidery.astro`, `palette.ts`, `render.ts`, `embroidery-stitches.ts`, `Home.astro`, `BaseLayout.astro`, `SiteFooter.astro`, `src/scripts/home-contact.ts` and all leather assets/manifests/generators stay untouched.

Also changes: none; this step only edits `src/styles/home.css`.

### 3. `tests/home/home.test.ts` — add `WEB-HOME-006` source contract test
Why: the CSS contract is source-level (selectors, token values and layer order) and takes millisecond coverage without needing a browser; the requirement registry also requires a test title starting with `WEB-HOME-006`.

Sketch:
```ts
it("WEB-HOME-006: defines dark contact-card tokens and text, focus and thread overrides for both theme selectors", () => {
  const surfacesCss = read("src/styles/surfaces.css");
  const homeCss = read("src/styles/home.css");
  const darkCard = cssRule(surfacesCss, ':root[data-theme="dark"] .leather-piece--card');
  const noJsCard = cssRule(surfacesCss, ':root:not([data-theme]) .leather-piece--card');
  // assert card/tile dark values, tint is last in --leather-sheen, noJs matches dark rule values
  // assert home.css dark card/title/links/hover/focus/thread rules and :root:not([data-theme]) mirrors
});
```

Watch out: existing `cssRule(surfacesCss, ".leather-piece--card")` returns the first/light rule because dark blocks are appended after the light rules; new assertions must pass the full dark selector (`:root[data-theme="dark"] .leather-piece--card`, `:root[data-theme="dark"] .leather-piece--tile`, `:root:not([data-theme]) …`). Assert `--leather-sheen` contains the radial gradient, then the diagonal gradient, then the `rgba(18, 11, 7, 0.8)` / `0.6` tint last. Keep every existing `WEB-HOME-005` assertion unchanged.

Also changes: none outside this file.

### 4. `tests/home/home.e2e.ts` — add `WEB-HOME-006` dark, light-return and no-JS e2e tests
Why: source tests cannot prove that the browser resolves dark custom properties to the intended computed colours, that the footer theme cycle restores light styling under a dark OS, or that the no-JS media fallback works. Real computed checks guard all three paths.

Sketch:
```ts
test("WEB-HOME-006: applies the dark contact-card skin in dark theme and restores light on explicit Light choice", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  // await expect(card).toBeVisible(); collect card/tile computed styles
  // card: backgroundColor rgb(61, 50, 38), --leather-base #3d3226, --rim #9a6f43,
  //       backgroundImage contains /leather-card.webp, --leather-sheen matches /rgba\(18,\s*11,\s*7,\s*0\.8\)/
  // tiles: backgroundColor rgb(76, 49, 29), --patch #4c311d, --rim #8b6239,
  //        backgroundImage still /leather-tile-2.webp..7.webp, --leather-sheen matches rgba(18, 11, 7, 0.6)
  // title color rgb(230, 200, 147); card/link color rgb(243, 239, 230);
  // Tab to first contact link -> matches(":focus-visible"), outlineColor rgb(243, 239, 230);
  // stitch --thread / .stitch-base stroke differs from light mix
  // click footer [data-theme-cycle] (Auto -> Light): data-theme="light", card backgroundColor rgb(233, 205, 160),
  // tile backgroundColor rgb(162, 105, 63), title color rgb(86, 66, 42), --patch #a2693f
});
test("WEB-HOME-006: applies the dark contact-card skin without JavaScript in a dark system theme", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, colorScheme: "dark" });
  // no data-theme attribute; same dark card/tile/background/colour assertions from the media query
});
```

Watch out: use `page.emulateMedia({ colorScheme: "dark" })` before `goto` so the BaseLayout pre-paint script resolves Auto to dark; the first footer click goes Auto → Light, proving `:root:not([data-theme])` does not leak dark styling while `data-theme="light"` is present. Existing `WEB-HOME-005` light test and `waitForGlyphs(page)` helper stay unchanged. For focus, establish keyboard modality by tabbing until the first `.home-contact-links a` is `document.activeElement`, assert `element.matches(":focus-visible")`, then read `getComputedStyle(element).outlineColor`; a plain `link.focus()` without prior keyboard interaction may not match `:focus-visible` in Chromium. Reuse the `matches(":focus-visible")` + outline assertions pattern from `tests/site-chrome.e2e.ts`. For stitch colour, collect `getComputedStyle(stitchSvg).getPropertyValue("--thread").trim()` (and/or resolved `.stitch-base` stroke) in light and dark and assert they differ; do not assert exact serialization of `color-mix()` if the browser resolves it to a colour space string (the source test pins the exact mixes).

Also changes: none outside this file.

### 5. `docs/requirements/home-page.md` and `docs/requirements/index.md` — register `WEB-HOME-006` and scope `WEB-HOME-005`
Why: every implemented requirement must have a matching record, Code/Tests paths and test title in the registry; `WEB-HOME-005`'s light tan wording would otherwise contradict the dark skin.

Sketch:
```md
### WEB-HOME-006 — Contact card dark theme
- Type: must do · Status: implemented · Priority: P1
- Statement: In dark theme ... (the WEB-HOME-006 wording in Requirements above)
- Why: The light tan leather surfaces clash with the inverted dark page, and the dark title/text/focus colours would be unreadable once the leather is darkened; CSS-only dark tokens fix this without duplicating generated textures.
- Code: src/styles/surfaces.css, src/styles/home.css
- Tests: tests/home/home.test.ts, tests/home/home.e2e.ts
- Links: related to WEB-FRAME-004, WEB-HOME-005
```
Also changes: none outside `docs/requirements/home-page.md` and `docs/requirements/index.md`. Apply these doc edits: add the `- WEB-HOME-006 · Contact card dark theme · must do · implemented` bullet under `home-page` in `index.md`; add `WEB-HOME-006` to `WEB-HOME-005`'s Links in both files; add a `- WEB-HOME-006 related to WEB-FRAME-004, WEB-HOME-005 — the dark contact-card skin follows the shared theme cycle and complements the light-theme card.` line to the index Links section; add "dark-theme contact card skin" to the `home-page` Covers text in both `index.md` and `home-page.md` and mention dark-mode styling in the `home-page.md` Purpose line.

Watch out: `tests/requirements/registry.test.ts` matches index and area titles/types/statuses exactly, checks all Code paths exist on disk (`src/styles/surfaces.css` and `src/styles/home.css` already exist) and requires a test title starting with `WEB-HOME-006:`. The `home-page` area Code column in `index.md` and the `WEB-HOME-005` Code/Tests lines already include the touched files, so no new paths are added. No new requirement area, split or move.

## Decisions already made
- CSS-only darkening via a translucent tint last in dark `--leather-sheen`, no new textures — why: reuses the existing `::before` sheen overlay that already sits above the texture and below card content, keeps assets/generators unchanged and matches the user's Option B — rests on: `.leather-piece::before` z-index 2, `.home-contact-card-title`/`.home-contact-links` z-index 3, `.stitch-border` z-index 4, `leather.ts` baked WebPs — reconsider if: visual check shows the tint flattens leather grain too much (tune only tint alpha first; if still poor, revisit Option A dark textures).
- Fixed dark palette values (`#3d3226`/`#4c311d`, `#9a6f43`/`#8b6239`, `#f3efe6`, `#e6c893`, thread mixes) — why: follows the warm dark browns and cream ink already used in `places.css`/`main.css` and keeps tile/card hierarchy under inverted paper/ink — rests on: `places.css` dark tokens, `main.css` dark ink, analysis colour math — reconsider if: contrast or visual review on real screens shows the card/tiles too similar, too dark or muddied.
- Duplicate dark declarations under `:root[data-theme="dark"]` and `@media (prefers-color-scheme: dark) { :root:not([data-theme]) … }` — why: matches the established convention in `places.css`/`main.css`, covers no-JS before paint and keeps light rules/tests untouched — rests on: `BaseLayout.astro` pre-paint script and `main.css` no-JS media block — reconsider if: the project later adopts `light-dark()` or a shared theme-token mechanism across all stylesheets.
- Keep embroidery SVG threads and `stitching.css` unchanged; override only `--thread` in `home.css` — why: existing cream/gold thread tones read on the dark leather, while the tile default stitch mix depends on now-dark `--patch` and the card already customises `--thread` in `home.css` — rests on: `palette.ts`/`render.ts` literal colours, `stitching.css` mix recipe, existing card override test — reconsider if: visual check finds underlay/shadow illegible, or a second element starts using `.leather-piece--tile` + `.stitch-border` without a `home.css` override.
- Keep light declarations byte-for-byte before appended dark blocks; query dark selectors explicitly in new tests — why: existing exact-string tests pin light values and `cssRule` helpers read the first matching rule — rests on: `tests/home/home.test.ts` and `tests/rendering/craft-library.test.ts` — reconsider if: a future cleanup migrates light tokens and tests together.
- Add separate `WEB-HOME-006` requirement and scope `WEB-HOME-005` dye wording to the light theme — why: dark skin is a distinct visitor-facing behaviour with its own tests, while `WEB-HOME-005` remains the structure/light-look contract — rests on: `docs/requirements/home-page.md`/`index.md` and registry rules — reconsider if: the user prefers folding it into `WEB-HOME-005`.

## Tests first
- `tests/home/home.test.ts::"WEB-HOME-006: defines dark contact-card tokens and text, focus and thread overrides for both theme selectors"` — asserts the dark selector rules, exact dark token values, tint layer order in `--leather-sheen`, media-fallback mirrors and dark `home.css` text/focus/thread rules — fails today because no dark rules exist in `surfaces.css` or `home.css`.
- `tests/home/home.e2e.ts::"WEB-HOME-006: applies the dark contact-card skin in dark theme and restores light on explicit Light choice"` — emulates dark system theme, checks computed dark card/tile backgrounds, tokens, texture URLs, title/link/focus colours, stitch thread change, then cycles footer Auto → Light and checks light colours return — fails today because computed card/tile colours stay light.
- `tests/home/home.e2e.ts::"WEB-HOME-006: applies the dark contact-card skin without JavaScript in a dark system theme"` — JS-disabled dark context checks no `data-theme` attribute and the same dark computed values via the media query — fails today because the no-JS media rules do not exist.
- Existing `tests/home/home.test.ts::"WEB-HOME-005: …"` and `tests/home/home.e2e.ts::"WEB-HOME-005: …"` tests remain unchanged and must keep passing as the light-theme regression guard.
- Requirements registry test `tests/requirements/registry.test.ts::"requirements registry: every implemented requirement has a test title and index matches area files"` passes once the `WEB-HOME-006` title and records exist.

## Risks
- Dark tint layer ordered wrongly (first instead of last in `--leather-sheen`) would dim the sheen highlights too — handled by source assertion on layer order and visual check; tint must remain last.
- Dark selectors accidentally change light mode or explicit Light under dark OS — handled by keeping all light rules unchanged and before dark blocks, using `:root[data-theme="dark"]`/`:root:not([data-theme])` only, and the footer Auto → Light e2e check while emulating a dark system.
- Existing source tests match CSS by substring or first rule — handled by appending dark rules after light ones and having `WEB-HOME-006` tests query full dark selectors; forbidden tokens/selectors (`--patch:`, `--rim:`, `--leather-texture`, `.leather-piece`, `.stitch-border` in `home.css`; `.home-contact-card` in `surfaces.css`) stay out of the wrong files.
- Dark leather looks muddy or loses grain, or card/tile contrast is weak — handled by review of computed values and a visual check at narrow and desktop widths in dark theme; only the dark `--leather-sheen` alphas/colours need adjustment if needed.
- Embroidery underlay/shadow or stitch borders become hard to read on dark leather — handled by keeping light thread palette, explicit dark `--thread` mixes and visual checks; if underlay proves illegible, it would be a separate follow-up rather than changing generated SVG data here.
- Flash of light `--leather-base`/`--patch` before WebP decode — handled by setting dark fallback colours to the tinted averages (`#3d3226`, `#4c311d`).
- Requirement registry drift (missing bullet, mismatched title/type/status or missing test prefix) — handled by adding `WEB-HOME-006` to both docs and running `pnpm test`, which includes `tests/requirements/registry.test.ts`.
- Out of scope: `ProfileCard` light paper styling in `site-chrome.css` remains unchanged.

## Exit checks
- [x] The tests above pass.
- [x] Existing `WEB-HOME-005` and `craft-library` tests pass unchanged; no files under `public/` or `scripts/` changed.
- [x] The project's type check, lint, format check, tests and build pass (`pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm test:e2e`, `pnpm build`).
- [x] Visual check of `/` in light, dark, auto and no-JS dark at narrow (390px) and desktop widths shows readable title/text/focus, visible stitch borders and dark leather texture.
- [x] Requirements updated and checked.
- [x] Review is clean.

Requirements checked: `WEB-HOME-006` added in `home-page`, `WEB-HOME-005` scoped/linked, `docs/requirements/index.md` synced, registry test passing.
