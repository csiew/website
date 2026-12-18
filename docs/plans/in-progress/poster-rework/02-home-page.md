# Phase 2 — Home component and inline shapes

Status: complete
Depends on: Phase 1
Requirements: WEB-HOME-001, WEB-HOME-002, WEB-HOME-003, WEB-HOME-004

## Why

The current homepage is a short about blurb followed by a nested outliner. The approved direction is a Geoform-style prose poster under the global tab menubar: three flowing stanzas that introduce Clarence and his work, with flat geometric shapes embedded in the words as the only decoration. Page navigation now belongs to the menubar, so the old choppy “Projects. Posts. Contact.” stanza is gone.

## Requirements

- Add: WEB-HOME-001 — `/` renders `Home` with `page="home"`, `flushMain` and `showShuffle`; exactly three `.home-stanza` sections use the approved flowing copy, and a visually hidden `h1` names the page. — must do — home-page
- Add: WEB-HOME-002 — Each of the three stanzas receives 5–12 inline SVG shapes from seven forms and eight inks; shapes are `aria-hidden`, leave the text content unchanged, stay out of `[data-keep]` spans and punctuation, and at most one shape sits inside a word. — must do — home-page
- Add: WEB-HOME-003 — Clicking or tapping non-link, non-button text inside the home poster or activating the footer `Shuffle shapes` button re-deals the shapes without changing URL, history, local storage or session storage; menubar links and buttons never shuffle; the poster works without JavaScript. — must do — home-page
- Add: WEB-HOME-004 — At 320, 390, 768, 1024, 1440 and 1920px the poster has no horizontal overflow, no clipped words and no `.home-word` extends beyond its stanza; mobile type uses `14.2vw`. — how well — home-page
- New area: `home-page` — add `docs/requirements/home-page.md` and its row in `docs/requirements/index.md`.

## Before and after

Before: `/` renders `AboutContent` and `Outline` under the old `NavBar`, with `home.css` for the outline and `about.css` for the blurb. The homepage still uses the old palette and old header.

After: `/` renders `Home` below the yellow Home tab and yellow band. Three Inter Tight poster stanzas fill the page with inline geometric shapes; no giant link stanza, About component or outline remains. A small footer below the poster carries contact links, theme and shuffle control. Old homepage components, styles and outliner tests are removed.

## Changes, in order

### 1. `src/lib/shapes.ts` — shared shape forms and ink palette

Why: the homepage script and the Phase 3 row markers must use the same seven forms and eight colours; defining them once keeps shape identity consistent.

Sketch:
```
export type ShapeForm = { width: number; height: number; inlineHeight: number; mark: string };
export const SHAPE_FORMS: readonly ShapeForm[] = [/* circle, square, triangle, half-circle, quarter-circle, pill, arch */];
export const SHAPE_INKS = ["#f2a7c3", "#f4d23c", "#3ba6dd", "#e0453f", "#6dbe4e", "#9c82e0", "#f06a2c", "#43c6ac"] as const;
export function shapeFor(index: number): { form: ShapeForm; ink: string };
```

Watch out: `inlineHeight` follows the Geoform reference: `0.72em` for most forms and `0.42em` for the wide half-circle; SVG `viewBox` uses `width` × `height`. `shapeFor` is deterministic by row index (form and ink cycle independently so markers do not repeat every row in a dull pattern).

Also changes: none; the file is imported by `home-shapes.ts` and later `ShapeGlyph.astro`.

### 2. `src/components/Home.astro` — three-stanza prose and markup

Why: the user asked for the homepage component to be named `Home` and for flowing prose instead of choppy fragments; keeping the copy in one component makes the stanzas and `data-keep` spans easy to edit and test.

Sketch:
```
<article class="home-poster" data-home-poster aria-labelledby="home-heading">
  <h1 id="home-heading" class="sr-only">Clarence Siew — software engineer in Melbourne</h1>
  <section class="home-stanza" data-home-stanza data-shapes>
    <p>I'm <span data-keep>Clarence</span> <span data-keep>Siew</span>, a software engineer in Melbourne. I build web apps, services, and browser extensions. I also occasionally experiment with mobile and desktop apps and Linux distributions.</p>
  </section>
  <!-- stanza 2 and stanza 3, both with data-shapes -->
</article>
<script>import "../scripts/home-shapes";</script>
```

Approved copy for this plan:
1. `I'm Clarence Siew, a software engineer in Melbourne. I build web apps, services, and browser extensions. I also occasionally experiment with mobile and desktop apps and Linux distributions.`
2. `I started coding at ten with Windows batch scripts. These days I spend my time exploring frontend architecture, making small technical obsessions useful, and learning through side projects.`
3. `I grew up in sunny Penang, Malaysia, and now call Melbourne home. This site is where I collect what I've built and what I've learned along the way.`

Watch out: `data-keep` wraps each word of the name separately so the name can wrap between `Clarence` and `Siew` on a 320px screen. There is no navigation stanza and no `<a>` inside the poster; navigation comes from `MenuBar` and contact from `SiteFooter`. Use straight apostrophes consistent with existing site copy. Keep the hidden `h1` as the only heading on the homepage.

Also changes: none.

### 3. `src/scripts/home-shapes.ts` — progressive inline shapes and shuffle

Why: the reference’s shapes are added in the browser so the clean text remains the source of truth for search, copy, screen readers and no-JavaScript visitors.

Sketch:
```
const stanzas = [...document.querySelectorAll<HTMLElement>("[data-home-stanza][data-shapes]")];
const pristine = stanzas.map((el) => el.innerHTML);
function scatter(seed: number): void { /* walk text nodes, pick letter boundaries, insert SVG, wrap words */ }
function shuffle(): void { /* new random seed, restore pristine, scatter */ }
const TARGET = (words: number, candidates: number) => Math.min(candidates, 12, Math.max(5, Math.round(words / 2.2)));
// pointerup triggers shuffle only when the target is inside [data-home-poster] and:
const isTap = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10 && performance.now() - down.t < 600;
if (!isTap || !target.closest("[data-home-poster]") || target.closest("a, button") || String(getSelection()).trim()) return;
```
Target rules:
- Fixed initial seed so first paint is reproducible; each shuffle picks a new seed with `Math.random()`.
- Candidate positions sit only between two ASCII letters inside a word; reject text nodes under `a`, `button`, `[data-keep]`, `.home-shape`, or already wrapped words.
- Choose up to one position per word, spread through the stanza using the seeded generator; deal forms and inks from shuffled decks so neighbours do not repeat immediately.
- Insert `<svg class="home-shape" aria-hidden="true" focusable="false" viewBox="..." style="height:..em;width:..em;fill:..">`. After insertion, wrap each word plus any contained shape in `<span class="home-word">`.
- Shuffle button: `document.querySelector("[data-shape-shuffle]")` calls `shuffle()`. Pointer listener ignores non-primary buttons, targets outside `[data-home-poster]`, movements over 10px, presses over 600ms and selections; check `target instanceof Element` before calling `.closest`.

Watch out: `innerHTML` restore must use the saved pristine strings so repeated shuffles do not nest `.home-word` spans. Do not use `requestAnimationFrame` fades or timers; the reference’s inline version has no animation, which also makes reduced motion trivial. Exclude apostrophes automatically by requiring letter characters on both sides.

Also changes: `src/styles/home.css` adds `.home-word { white-space: nowrap; }`, `.home-shape { display: inline-block; vertical-align: baseline; margin: 0 0.04em; overflow: visible; pointer-events: none; }`. No `user-select: none`.

### 4. `src/styles/home.css` — rewrite as the full-bleed poster stylesheet

Why: `home.css` currently holds outliner styles; replacing it with poster layout styles keeps stylesheet names aligned with the `Home` component and avoids leaving an orphan file.

Sketch:
```
.home-poster {
  --poster-size: var(--display-size);
  padding: 0.12em var(--gutter) 0.2em;
  font-family: var(--font-display); font-weight: 800;
  font-size: var(--poster-size); line-height: 0.93; letter-spacing: -0.045em;
  color: var(--ink); background: var(--paper); overflow-x: clip;
}
.home-stanza + .home-stanza { margin-top: 0.55em; }
.home-stanza p { margin: 0; }
@media (max-width: 700px) { .home-poster { --poster-size: 14.2vw; } }
```

Watch out: `font-size` lives on `.home-poster`, so `margin-top: 0.55em` on stanzas resolves against the poster size because stanzas inherit it. `h1.sr-only` must stay visually hidden and not inherit the poster layout. Focus outlines are not needed inside the poster (no links), but hover/focus rules for footer shuffle and menubar tabs must remain visible. Do not add transitions unless they are removed under `prefers-reduced-motion: reduce`.

Also changes: old outline rules previously in `home.css` are removed with the `Outline` components.

### 5. `src/pages/index.astro` and cleanup — wire Home, retire outliner

Why: the homepage must stop rendering the old About/Outline layout and its assets.

Sketch:
```
<BaseLayout title={SITE.name} description={SITE.description} pathname="/" image="/profile.jpg"
  imageAlt={SITE.name} structuredData={structuredData} page="home" flushMain showShuffle>
  <Home />
</BaseLayout>
```

Watch out: keep the existing `Person` and `WebSite` JSON-LD objects and metadata props unchanged. Update `BaseLayout.astro` to drop `about.css` import while keeping the rewritten `home.css`. Delete `src/components/AboutContent.astro`, `src/components/Outline.astro`, `src/components/OutlineNode.astro` and `src/styles/about.css`. Delete `tests/outliner/` tests and update `tests/integration/build-and-routes.test.ts` where it reads `Outline.astro`; assert the built homepage lacks `?outline=`, `#outline` and `[data-outline-node]` instead. `@lucide/astro` becomes unused; leave dependency removal to Phase 4.

Also changes: `docs/requirements/index.md` gets the `home-page` row; `docs/requirements/home-page.md` records WEB-HOME-001..004 as planned, then implemented after tests pass.

## Decisions already made

- Component name is `Home` (`src/components/Home.astro`) — why: explicit user feedback — rests on: user asked for `Home`, not `HomePoster` — reconsider if: none.
- Three flowing prose stanzas with no giant navigation stanza — why: user found the old copy stale and choppy for the menubar design; navigation is now global tabs — rests on: user feedback and selected Home / Projects / Posts tabs — reconsider if: the prose needs another stanza or a closing contact line.
- Approved copy uses the user’s example sentence as stanza 1, then current About facts about coding since ten, frontend architecture, Penang and Melbourne — why: updates stale copy while staying factual — rests on: user’s sample sentence and `AboutContent.astro` — reconsider if: the user wants a shorter or more playful voice.
- Fixed initial shape seed and random reshuffle — why: keeps the first impression stable and screenshot-friendly while preserving the reference’s play — rests on: Geoform re-deals on click/tap; its JS uses a seeded generator for placement — reconsider if: every page load should show a new arrangement.
- No animation, fade or drag behaviour — why: the current Geoform reference is static inline shapes that re-deal, and the site must respect reduced motion with little code — rests on: reference HTML/CSS reviewed during analysis — reconsider if: the user wants draggable cut-outs later.
- Do not copy Geoform’s `®`, logo, wording or `user-select: none` — why: this is a personal site with readable, copyable text — rests on: Geoform’s CSS disables selection as a poster choice; accessibility baseline in `site-frame` — reconsider if: none; this is a deliberate accessibility rule.
- Keep hidden `h1` and no visible heading — why: poster copy is the visual headline but the document still needs an accessible page title — rests on: Phase 1 `.sr-only` utility and heading hierarchy requirements — reconsider if: a visible heading is needed for SEO or design.

## Tests first

- `tests/home/home.test.ts::"WEB-HOME-001: renders three prose stanzas with the approved copy and one visually hidden heading"` — source check; fails before `Home.astro` exists.
- `tests/home/home.test.ts::"WEB-HOME-002: defines seven shape forms and eight inks and imports the home shape script"` — checks `src/lib/shapes.ts` and `Home.astro`; fails today.
- `tests/home/home.e2e.ts::"WEB-HOME-001: shows the three-stanza prose homepage under the yellow Home tab without the old outline"` — checks `/` has three stanzas, exact copy, hidden heading, no outline nav, active Home tab and paper body; fails today.
- `tests/home/home.e2e.ts::"WEB-HOME-002: inserts hidden inline shapes without changing the readable text"` — checks each stanza has 5–12 shapes, SVGs are `aria-hidden`, textContent matches clean copy, no shapes in `[data-keep]` or punctuation, at most one shape per word; fails today.
- `tests/home/home.e2e.ts::"WEB-HOME-003: shuffles shapes from the footer button and poster taps without changing URL, history or storage"` — captures shape arrangement, clicks shuffle and poster text, checks arrangement changes, URL/history/storage unchanged; clicks a menubar tab and checks navigation still works and does not shuffle; fails today.
- `tests/home/home.e2e.ts::"WEB-HOME-003: keeps the poster text and menubar links usable without JavaScript"` — JS-disabled context has zero shapes, complete text and working tabs; fails today.
- `tests/home/home.e2e.ts::"WEB-HOME-004: fits the poster without horizontal overflow from 320px to 1920px"` — loops 320, 390, 768, 1024, 1440 and 1920; checks scroll width, `.home-word` bounds and no clipping; fails today.
- Update `tests/integration/build-and-routes.test.ts` to drop its `Outline.astro` source assertion; keep its `WEB-FRAME-005` title and check built homepage HTML instead.

## Risks

- Inline shapes make words wider than a 320px line and cause clipping or horizontal scroll — handled by per-word `.home-word { white-space: nowrap }`, `overflow-x: clip` only as a last guard, 14.2vw mobile sizing, letter-boundary candidate selection and the 320–1920px E2E loop. If 320px still overflows, lower the mobile size or skip candidate words longer than 9 letters.
- Shuffle pointer handler fires on scroll, selection, menubar tab clicks or footer controls — handled by requiring `[data-home-poster]` in the target chain, skipping `a, button`, the 10px/600ms threshold, non-empty selection and non-primary buttons, plus explicit E2E tests.
- Shape injection corrupts accessible text or punctuation — handled by inserting only between ASCII letters, never in `data-keep`, wrapping words without changing textContent, and asserting normalized text content in E2E.
- Old outliner tests or docs references linger — handled by deleting `tests/outliner/` and updating the build/routes test in this phase; grep in Phase 4 confirms no orphan references.
- Initial shape layout differs between test runs — fixed initial seed makes first load deterministic; shuffle tests compare two arrangements rather than exact expected positions.

## Exit checks

- [x] The tests above pass.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm test:e2e` pass.
- [x] Requirements registry updated with `home-page` and checked.
- [x] Review is clean.
