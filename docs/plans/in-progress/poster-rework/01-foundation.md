# Phase 1 — Foundation and site frame

Status: complete
Depends on: none
Requirements: WEB-FRAME-001, WEB-FRAME-002, WEB-FRAME-003, WEB-FRAME-004, WEB-FRAME-005, WEB-FRAME-007, WEB-FRAME-008

## Why

The site is moving from a centered editorial page with a photo header and a homepage outliner to a Geoform-style poster homepage with a global menubar, vibrant page colours and tiny footer utilities. The foundation has to exist before the homepage or inner pages are rebuilt, or each phase would invent its own colours, fonts, navigation, footer and theme logic.

The global menubar is shared across every page: `Home`, `Projects` and `Posts` are tabs with their own page colours. The active tab merges into a full-width coloured header band at the top of the page; the rest of the page stays paper white. The existing theme control moves to the footer so the Auto / Light / Dark behaviour keeps working while the layout changes.

## Requirements

- Add: WEB-FRAME-001 — `src/styles/main.css` defines paper, ink, muted and rule tokens, the eight shape colours, light and dark values, font stacks, gutters, display size, tab radii, fillet size and band height; Inter Tight 800 is self-hosted and preloaded; old olive/beige colour values are removed. — must do — site-frame
- Add: WEB-FRAME-002 — Every page renders a global `MenuBar` with `Home`, `Projects` and `Posts` page links as tabs; the tab matching the current page has `aria-current="page"`, and project and post detail pages activate their parent section tab. — must do — site-frame
- Add: WEB-FRAME-003 — Every page renders a footer with `#contact`, the six `CONTACT_LINKS` links, RSS, copyright and one theme button; Contact is not a menubar tab. — must do — site-frame
- Add: WEB-FRAME-004 — The footer theme button cycles Auto → Light → Dark → Auto, updates the document theme and accessible label, persists to `localStorage`, and applies before paint. — must do — site-frame
- Add: WEB-FRAME-005 — Retained routes, feeds, sitemap, robots, metadata and retired-route exclusions stay unchanged. — must do — site-frame
- Add: WEB-FRAME-007 — Tabs, links and buttons show visible focus outlines, body text stays selectable, and motion is removed or disabled under `prefers-reduced-motion: reduce`. — how well — site-frame
- Add: WEB-FRAME-008 — Each page key maps to a vibrant colour (Home yellow, Projects orange, Posts teal, Tags green, 404 blue); tabs always show their own page colour; the active tab has large top corner radii and inverted bottom fillets that merge into a full-width band of the same colour, while page content stays on paper. — must do — site-frame
- New area: `site-frame` — shared layout, menubar, tab/band geometry, theme, footer, contact and route contracts. This creates `docs/requirements/index.md` and `docs/requirements/site-frame.md`; `home-page` and `content-pages` are added in Phases 2 and 3.

## Before and after

Before: `BaseLayout.astro` imports `NavBar.astro`, which holds the photo, wordmark and theme button. The footer is a single copyright line. `main.css` uses a 960px centered column, Inter display type and olive/beige accents.

After: every page uses `BaseLayout.astro` with a `page` key. The layout renders the global `MenuBar` with three coloured tabs and a page-colour band, then `<main>`, then `SiteFooter` with contact links and the theme button. `main.css` provides the new paper/ink tokens, the eight-colour shape palette, tab geometry tokens and a self-hosted Inter Tight display face. Existing inner-page markup continues to render below the new band until Phases 2 and 3.

## Changes, in order

### 1. `docs/requirements/` — create the requirements registry and `site-frame` area

Why: every later phase needs stable requirement ids that tests can name.

Sketch:
```
docs/requirements/index.md       # Id prefix WEB; area definition; site-frame row; links/rules
docs/requirements/site-frame.md  # WEB-FRAME-001..005, 007, 008, status planned then implemented
```

Watch out: create only the `site-frame` area file in this phase. Do not create empty placeholder area files for `home-page` or `content-pages`; Phases 2 and 3 add those rows and files with their requirements.

Also changes: none.

### 2. `public/fonts/` and `src/styles/main.css` — add display font and new tokens

Why: the Geoform look depends on one heavy, tight grotesk and a flat palette; old olive/beige accents clash with the vibrant page colours and shape colours.

Sketch:
```
@font-face { font-family: "Inter Tight"; font-weight: 800; font-display: swap;
  src: url("/fonts/inter-tight-800.woff2") format("woff2"); }

:root {
  --paper-rgb: 255, 255, 255; --ink-rgb: 17, 17, 17;
  --muted-rgb: 92, 92, 92; --rule-rgb: 17, 17, 17;
  --paper: rgb(var(--paper-rgb)); --ink: rgb(var(--ink-rgb));
  --muted: rgb(var(--muted-rgb)); --rule: rgba(var(--rule-rgb), 0.18);
  --font-display: "Inter Tight", "Helvetica Neue", Helvetica, Arial, sans-serif;
  --font-body: "Inter", system-ui, sans-serif; --font-mono: "JetBrains Mono", monospace;
  --display-size: clamp(2.5rem, 10.9vw, 14.375rem); --gutter: 1.2vw;
  --tab-radius: clamp(1rem, 2vw, 1.75rem); --tab-fillet: clamp(0.65rem, 1.2vw, 1rem);
  --band-height: clamp(0.75rem, 1.8vw, 1.5rem);
  --shape-pink: #f2a7c3; /* plus yellow, blue, red, green, purple, orange, teal */
  /* temporary aliases: --bg, --fg, --fg-rgb, --fg-secondary, --accent, --accent-rgb,
     --accent-secondary, --border-color, --body-font, --header-font, --label-font, ... */
}
:root[data-theme="dark"] { --paper-rgb: 17, 17, 17; --ink-rgb: 243, 239, 230; --muted-rgb: 176, 170, 158; --rule-rgb: 243, 239, 230; }
```

Watch out: keep the existing `@media (prefers-color-scheme: dark) { :root:not([data-theme]) { ... } }` fallback so the page still behaves when the inline theme script does not run. Keep every old variable that still appears in `src/styles/post.css`, `project.css`, `link-list.css`, `not-found.css`, `home.css` and `about.css` mapped through aliases. Add `.sr-only` for the homepage heading. Add a `@media (prefers-reduced-motion: reduce)` rule that removes or shortens transitions and animations. Change the Google Fonts `@import` to keep Inter and JetBrains Mono only. Tab labels always use fixed dark ink (`#111`) on their vibrant backgrounds so dark mode does not put off-white text on yellow/orange.

Also changes: download the Inter Tight 800 latin WOFF2 file and its OFL licence text into `public/fonts/`; add `<link rel="preload" href="/fonts/inter-tight-800.woff2" as="font" type="font/woff2" crossorigin />` to `BaseLayout.astro`.

### 3. `src/lib/pages.ts`, `src/components/MenuBar.astro` and `src/styles/site-chrome.css` — global tab menubar and page band

Why: the user asked for a global menubar with page links as tabs, each showing its page colour, large top corner radii and inverted bottom radii that blend into the page. A single mapping plus one component keeps every page consistent.

Sketch:
```
export type PageKey = "home" | "projects" | "posts" | "tags" | "not-found";
export type TabKey = "home" | "projects" | "posts";
export const MENU_TABS: readonly { key: TabKey; label: string; href: string; colour: string }[] = [
  { key: "home", label: "Home", href: "/", colour: "#f4d23c" },
  { key: "projects", label: "Projects", href: "/projects", colour: "#f06a2c" },
  { key: "posts", label: "Posts", href: "/posts", colour: "#43c6ac" },
];
export const PAGE_META: Record<PageKey, { colour: string; activeTab: TabKey | null }> = {
  home: { colour: "#f4d23c", activeTab: "home" }, projects: { colour: "#f06a2c", activeTab: "projects" },
  posts: { colour: "#43c6ac", activeTab: "posts" }, tags: { colour: "#6dbe4e", activeTab: null },
  "not-found": { colour: "#3ba6dd", activeTab: null },
};
```
```
<header class="menubar" data-page={page} style={`--page-colour:${meta.colour}`}>
  <nav class="menubar-tabs" aria-label="Primary">
    {MENU_TABS.map((tab) => (
      <a class:list={["menubar-tab", `menubar-tab--${tab.key}`]} href={tab.href}
        style={`--tab-colour:${tab.colour}`}
        aria-current={meta.activeTab === tab.key ? "page" : undefined}>{tab.label}</a>
    ))}
  </nav>
  <div class="menubar-band" aria-hidden="true"></div>
</header>
```
```
.menubar { background: var(--paper); }
.menubar-tabs { display: flex; align-items: flex-end; gap: clamp(1.5rem, 3vw, 2.5rem); padding: 0.75rem var(--gutter) 0; }
.menubar-tab { --tab-colour: var(--page-colour); background: var(--tab-colour); color: #111; font-family: var(--font-display);
  font-weight: 800; line-height: 1; padding: 0.55rem 1.2rem 0.45rem; text-decoration: none;
  border-radius: var(--tab-radius) var(--tab-radius) 0 0; }
.menubar-tab[aria-current="page"] { position: relative; padding-top: 0.85rem; } /* bottom fillets: ::before / ::after, width/height var(--tab-fillet) */
.menubar-band { height: var(--band-height); background: var(--page-colour); }
```
Tab/band rules:
- All three tabs always show their own page colour. Labels are sentence case, no icons, no pills and no shadows.
- Every tab has large top corner radii. Inactive tabs sit flush on the band with flat bottoms. The active tab is taller and gets outward-curving inverted bottom fillets in its own colour on both bottom edges, so it flows into the page band of the same colour.
- The page band spans the full viewport width. Page content stays on `var(--paper)` below it in both themes; `main` has no page-colour background.
- Active tab mapping: Home on `/`; Projects on `/projects` and `/projects/<slug>`; Posts on `/posts` and `/posts/<slug>`. Tag pages use green and the 404 uses blue, with no tab active. Contact is not a tab.
- In dark mode the band and tab colours stay vibrant and tab labels stay dark `#111`; only paper/ink invert.

Watch out: leave enough gap between tabs for the bottom fillets (`2 × --tab-fillet` plus spacing) and keep the row within 320px at the smallest type step. Use pseudo-elements with `radial-gradient` or an equivalent mask for the concave bottom corners; do not use a flat square tab with only top radii. Make sure the fillets sit at the tab's bottom edge touching the band, not below it over the content. Keep the active tab's `aria-current` state the only difference between active and inactive geometry. `MenuBar` replaces `NavBar.astro`; do not add Back, Feed, avatar, menu toggle or theme controls.

Also changes: delete `src/components/NavBar.astro` and `src/styles/navbar.css` after `BaseLayout.astro` switches to `MenuBar`. Put `.menubar`, `.menubar-tabs`, `.menubar-tab`, `.menubar-band` and footer rules in `src/styles/site-chrome.css`.

### 4. `src/components/SiteFooter.astro` and `src/styles/site-chrome.css` — move theme and contact to the footer

Why: the reference site keeps only tiny footer links; the footer owns contact links and the theme button while the menubar owns page tabs.

Sketch:
```
---
import { CONTACT_LINKS } from "../lib/contact";
const { showShuffle = false } = Astro.props;
const year = new Date().getFullYear();
---
<footer class="site-footer">
  <section id="contact" class="site-footer-contact" aria-label="Contact">
    {CONTACT_LINKS.map((link) => <a href={link.url} target="_blank" rel="noreferrer"
      aria-label={`${link.title} (external link)`}>{link.title}</a>)}
  </section>
  <div class="site-footer-legal">
    <span>© {year} Clarence Siew</span><a href="/rss.xml">RSS</a>
    <button type="button" data-theme-cycle aria-label="Theme: Auto. Activate to switch to Light.">
      Theme: <span data-theme-label>Auto</span>
    </button>
    {showShuffle && <button type="button" data-shape-shuffle>Shuffle shapes</button>}
  </div>
  <script is:inline>/* same order, labels, localStorage key "theme", themechange event */</script>
</footer>
```

Watch out: copy the theme order and event contract from `NavBar.astro` exactly: `["auto", "light", "dark"]`, labels `Auto`/`Light`/`Dark`, `window.setThemePreference(...)`, `themechange`, `data-theme-preference`, `data-theme`. Do not hide `[data-theme-label]` on narrow screens. Make both footer rows wrap on small screens and keep tap targets comfortable. Keep external contact links only in the contact section; do not duplicate them in the legal row.

Also changes: `site-chrome.css` holds the footer rules and `.theme-cycle` styling.

### 5. `src/layouts/BaseLayout.astro` and pages — page prop, menubar and configurable main padding

Why: the homepage needs edge-to-edge main content, inner pages keep page padding, and every page must tell the menubar which tab and colour is active.

Sketch:
```
import { PAGE_META, type PageKey } from "../lib/pages";
type Props = { /* existing fields */; page: PageKey; flushMain?: boolean; showShuffle?: boolean };
const { ..., page, flushMain = false, showShuffle = false } = Astro.props;
...
<MenuBar page={page} />
<main id="main" class:list={{ "main--flush": flushMain }}><slot /></main>
<SiteFooter showShuffle={showShuffle} />
```
In `main.css`: `#root` is a full-width flex column with `min-height: 100vh`; `body` and `main` use `var(--paper)`; `main` has `flex: 1; padding: clamp(2.25rem, 4vw, 3.75rem) var(--gutter) clamp(3rem, 7vw, 5.5rem);`; `.main--flush { padding: 0; }`; mobile `--gutter: 2vw`.

Page props to add now: `src/pages/index.astro` `page="home"`, `posts/index.astro` and `posts/[slug].astro` `page="posts"`, `projects/index.astro` and `projects/[slug].astro` `page="projects"`, `tags/[tag].astro` `page="tags"`, `404.astro` `page="not-found"`. `index.astro` keeps its current About/Outline content until Phase 2 and does not pass `flushMain` yet.

Watch out: keep the complete `<head>` SEO block, JSON-LD rendering and early theme script intact. `PAGE_META` already drives the active tab and band colour; `BaseLayout` should not duplicate colour lists. Import `main.css`, `site-chrome.css` and keep `home.css`, `about.css`, `link-list.css`, `post.css`, `project.css` and `not-found.css` for now. Remove `NavBar` and `navbar.css` imports.

Also changes: `src/pages/index.astro`, `posts/index.astro`, `posts/[slug].astro`, `projects/index.astro`, `projects/[slug].astro`, `tags/[tag].astro`, `404.astro` add the `page` prop.

## Decisions already made

- Prefix `WEB`, area names `site-frame`, `home-page`, `content-pages` — why: short, visitor-facing areas that match the three parts of the rework — rests on: no existing `docs/requirements/` registry in the repo — reconsider if: the user wants a different prefix or area split.
- Global menubar tabs are Home, Projects and Posts; Contact stays in the footer — why: user selected this option — rests on: footer contact block already holds `CONTACT_LINKS` — reconsider if: contact should become a fourth tab.
- Coloured header band only; page body stays paper white — why: user selected this option — rests on: the active tab can merge into a full-width band while body text remains high-contrast on paper — reconsider if: whole-page colour is wanted later.
- Page colour mapping: Home yellow `#f4d23c`, Projects orange `#f06a2c`, Posts teal `#43c6ac`, Tags green `#6dbe4e`, 404 blue `#3ba6dd` — why: uses six of the eight shape colours with strong contrast against dark tab text and keeps detail pages tied to their section — rests on: Geoform palette and existing route groups — reconsider if: tag pages should inherit Posts colour and tab instead of having their own no-tab colour.
- Only the active tab carries inverted bottom fillets — why: its colour matches the page band, so the shape reads as one surface; inactive tabs are separate coloured tabs with rounded tops — rests on: band is the active page colour only — reconsider if: the user wants inverted radii on inactive tabs as well.
- Keep three-state Auto / Light / Dark theme in the footer — why: user selected this option — rests on: current `BaseLayout` theme script and `utility-navigation` tests rely on the order and `themechange` event — reconsider if: the user later chooses strict light-only Geoform styling.
- Self-host only Inter Tight 800 and keep the existing Inter / JetBrains Mono Google import — why: limits asset churn while removing the display-font network dependency — rests on: current `main.css` imports Inter and JetBrains Mono from Google Fonts; Inter Tight is a new face — reconsider if: all fonts should be self-hosted later.
- Keep `profile.jpg` as favicon and social image; no avatar in the menubar — why: the menubar uses page tabs and the image is still needed by metadata — rests on: `BaseLayout.astro` and `src/pages/index.astro` reference `/profile.jpg` — reconsider if: a new brand mark or favicon is designed.

## Tests first

- `tests/requirements/site-frame.test.ts::"WEB-FRAME-001: defines the paper and ink tokens, shape palette, display face and dark overrides"` — reads `src/styles/main.css` and `public/fonts/` expectations; fails today because olive/beige tokens exist and Inter Tight is absent.
- `tests/requirements/site-frame.test.ts::"WEB-FRAME-002: defines Home, Projects and Posts tabs and marks the active tab by page"` — reads `src/lib/pages.ts`, `MenuBar.astro` and `BaseLayout.astro`; fails today because `MenuBar.astro` and `pages.ts` do not exist.
- `tests/requirements/site-frame.test.ts::"WEB-FRAME-003: renders contact links, RSS and a single theme button in the footer"` — reads `SiteFooter.astro`; fails today because the footer is only a copyright line.
- `tests/requirements/site-frame.test.ts::"WEB-FRAME-004: keeps the auto, light, dark order and publishes themechange events"` — reads `SiteFooter.astro`; fails today because the theme code lives in `NavBar.astro`.
- `tests/requirements/site-frame.test.ts::"WEB-FRAME-007: removes selectable-text blocking and disables transitions for reduced motion"` — reads styles; fails today because reduced-motion handling is absent.
- `tests/requirements/site-frame.test.ts::"WEB-FRAME-008: maps each page key to a page colour and defines tab radii, fillets and band styles"` — reads `src/lib/pages.ts` and `site-chrome.css`; fails today.
- `tests/site-chrome.e2e.ts::"WEB-FRAME-002: shows Home, Projects and Posts tabs on every page and marks the current tab"` — checks `/`, `/projects`, `/projects/tab-shelf`, `/posts`, `/tags/react` and `/404`; fails today because there is no global tab menubar or `aria-current`.
- `tests/site-chrome.e2e.ts::"WEB-FRAME-003: shows the footer contact anchor, six contact links, RSS and theme control on every page"` — checks `/`, `/projects` and `/posts`; fails today because there is no contact footer or RSS link.
- `tests/site-chrome.e2e.ts::"WEB-FRAME-004: cycles theme preferences from the footer and persists the choice"` — checks Auto → Light → Dark → Auto, storage and reload; fails today because the footer has no theme button.
- `tests/site-chrome.e2e.ts::"WEB-FRAME-007: gives menubar tabs and footer controls a visible focus outline and keeps the page free of horizontal overflow at 390px"` — fails today because the menubar and footer controls do not exist.
- `tests/site-chrome.e2e.ts::"WEB-FRAME-008: merges the active tab into the coloured header band while keeping content on paper"` — checks computed top radii, active bottom pseudo-element fillets, active tab and band matching backgrounds, inactive tab backgrounds, and `main`/`body` paper backgrounds on `/projects` and `/posts`; fails today.
- `tests/integration/build-and-routes.test.ts::"WEB-FRAME-005: builds and serves all retained canonical routes and auxiliary endpoints"` and `tests/integration/build-and-routes.e2e.ts::"WEB-FRAME-005: serves retained routes and returns 404 for retired pages and variants"` — existing route, feed, retired-route and RSS tests keep passing and guard the rewritten layout; add the `WEB-FRAME-005` prefix to their titles.
- Retire `tests/layout.e2e.ts`, `tests/utility-navigation.test.ts` and `tests/utility-navigation.e2e.ts`; their old header assumptions are replaced by the new `site-chrome` tests.

## Risks

- Old page styles reference variables that disappear when olive/beige tokens are removed — handled by temporary aliases in `main.css`, removed in Phase 4 after all old styles are replaced.
- Inverted bottom fillets are hard to align with the band and may overlap neighbouring tabs — handled by spacing tabs at least `2 × --tab-fillet` apart, pinning fillets to the tab's bottom edge at the band top, and checking computed geometry in E2E plus visual review at 320–1920px.
- Three tabs plus fillets overflow a 320px screen — handled by a compact tab font/padding step and a 390px/320px overflow check.
- Active tab text becomes unreadable in dark mode — handled by fixed dark `#111` text on vibrant tab backgrounds in both themes.
- Theme behaviour regresses while moving code out of `NavBar.astro` — handled by keeping the exact order, storage key, event names and aria-label pattern, covered by unit and E2E tests.
- Tag pages and 404 have no matching menubar tab — handled by keeping the band colour and rendering no `aria-current`; tabs remain normal links.
- Self-hosted font path or weight is wrong — handled by preloading the WOFF2, checking a 200 response in E2E, and keeping `Helvetica Neue`/Arial fallbacks.

## Exit checks

- [x] The tests above pass.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm test:e2e` pass.
- [x] Requirements registry created and `site-frame` requirements checked.
- [x] Review is clean.
