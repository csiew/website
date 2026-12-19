# Phase 1 — Data foundation and pure logic

Status: complete
Depends on: none
Requirements: WEB-PLACES-001 (new area `places-page`); tests for the future WEB-PLACES-003 and WEB-PLACES-005 pure helpers

## Why
The places page needs one trustworthy source of location data and one shared set of pure rules for validation, search, filtering, grouping, area keys and URL state. If those rules live in the page or browser script, the list, the map and the tests can disagree, and bad hand-edited JSON can break the build or the browser later. Building this foundation first gives later phases a tested contract without changing any rendered page yet.

## Requirements
- Add: `WEB-PLACES-001` — Places JSON data and validation — must do — `places-page` — `src/data/places.json` holds an array of place records with `id`, `name`, `category` (`eat` or `visit`), `tags`, `country`, `city`, `suburb`, `address`, `latitude`, `longitude`, `googleMapsUrl`, `notes` and optional `website`; pure `validatePlaces` in `src/lib/places.ts` validates required fields, types, coordinate ranges, category values, URL scheme and exact allowed hosts, unique kebab-case ids, trimmed/lower-case unique tags and unambiguous area slugs, and throws one clear error listing every problem with its array index/id.
- New area, split or move: create `places-page` (`docs/requirements/places-page.md`) with the id prefix `WEB-PLACES`. Only `WEB-PLACES-001` is added in this phase because `tests/requirements/registry.test.ts` rejects planned records and missing Code paths; later phases add each requirement with its code and tests. No existing area is split, merged, renamed or moved.

## Before and after
Before: there is no places data file, no places logic module and no `places-page` requirement area. The 12 resolved Google Maps places exist only in the analysis.
After: `src/data/places.json` contains the 12 seeded places, `src/lib/places.ts` provides the validated data types and pure view/state helpers, tests prove the data and helpers, and `docs/requirements/places-page.md` + `index.md` register `WEB-PLACES-001`. No page or route renders yet.

## Changes, in order
### 1. `src/data/places.json` — seed the 12 places
Why: The page must be driven by one editable JSON file; the first records are the user-supplied places.
Sketch:
```json
[
  {
    "id": "wan-tan-mee-house",
    "name": "Wan Tan Mee House",
    "category": "eat",
    "tags": ["wan tan mee"],
    "country": "Malaysia",
    "city": "George Town",
    "suburb": "Pulau Tikus",
    "address": "Pulau Tikus, George Town, Penang, Malaysia",
    "latitude": 5.4305721,
    "longitude": 100.3125374,
    "googleMapsUrl": "https://www.google.com/maps/place/...",
    "notes": ""
  }
]
```
Watch out: use the pin coordinates (`!8m2!3d…!4d…`), not the viewport centre. Store the resolved canonical `https://www.google.com/maps/place/.../data=...` URL without `?entry=tts&g_ep=...&skid=...` tracking query. Use `category: "eat"` for all 12, short names from the analysis table (e.g. `Wan Tan Mee House`, `Melbourne CBD` as the suburb label), empty `notes`, no `website`, and only obvious name-derived tags (`wan tan mee`, `gelato`, `ice cream`, `pho`, `char koay teow`). The `address` is the readable locality line from the lookup table (e.g. `Pulau Tikus, George Town, Penang, Malaysia`, `Hawthorn, Melbourne, Victoria, Australia`, `Melbourne CBD, Melbourne, Victoria, Australia`) and stays easy for the user to edit later.
Also changes: none in this step.

### 2. `src/lib/places.ts` — share pure types, validation and view helpers
Why: The Astro page/component, browser script and tests all need the same rules; one browser-safe, side-effect-free module keeps them consistent.
Sketch:
```ts
type PlaceCategory = "eat" | "visit";
type Place = { id; name; category; tags; country; city; suburb; address; latitude; longitude; googleMapsUrl; notes; website? };
type PlaceGrouping = "area" | "category" | "none";
type PlaceFilters = { query: string; category: PlaceCategory | "all"; area: string; tag: string };
type PlacesState = PlaceFilters & { group: PlaceGrouping; selectedPlaceId: string | null };
const DEFAULT_PLACES_STATE = { query: "", category: "all", area: "", tag: "", group: "area", selectedPlaceId: null };
type AreaNode = { name; key; count; children: AreaNode[] };
type AreaOption = { key; label; depth; count };
type PlaceGroup = { key; label; depth; places: Place[]; children: PlaceGroup[] };
validatePlaces(input: unknown): Place[];       // throws one Error listing every problem
slugify(value: string): string;                 // lower, strip diacritics, non-alnum -> "-"
collectTags(places: Place[]): string[];         // sorted unique normalized tags
searchPlaces(places: Place[], query: string): Place[];
filterPlaces(places: Place[], filters: PlaceFilters): Place[];
buildAreaIndex(places: Place[]): AreaNode[];
buildAreaOptions(places: Place[]): AreaOption[];
groupPlaces(places: Place[], grouping: PlaceGrouping): PlaceGroup[];
countPlaces(visible: number, total: number): string;
parsePlacesState(search: string, places: Place[]): PlacesState;
serializePlacesState(state: PlacesState): string;
```
Watch out:
- No DOM, Node APIs, JSON import or module-load side effects.
- `validatePlaces` trims/normalizes returned strings, lower-cases/trims tags (collapsing duplicates is rejected rather than silently merged), rejects empty required strings, non-finite/out-of-range coordinates, unknown categories, non-kebab ids, duplicate ids, malformed URLs and hosts other than `www.google.com`/`google.com` with a `/maps/` path or `maps.app.goo.gl`; optional `website` must be `https:`. Reject two different area names under the same parent that slugify to the same key.
- Area keys are dot-joined lowercase slugs (`malaysia`, `malaysia.george-town`, `malaysia.george-town.pulau-tikus`); `buildAreaOptions` labels are names joined with `" / "`; the area filter matches the selected key and its descendants.
- Search is a case-insensitive trimmed substring match over `name`, `notes`, tags, `address`, `country`, `city` and `suburb`, never `category`. Tag filtering is exact on the normalized tag.
- `groupPlaces`: `area` nests country → city → suburb; `category` groups `Eat`/`Visit` (only non-empty groups); `none` returns one group `{ key: "all", label: "", depth: 0, places, children: [] }`. Places sort by `name` with `Intl.Collator("en", { sensitivity: "base", numeric: true })`, then `id`; group branches sort the same way. Only matching branches appear.
- `parsePlacesState`: params `q`, `category`, `area`, `tag`, `group`, `place`; trim `q`; drop unknown categories, areas, tags, group values and place ids; default `group` is `area`; clear `selectedPlaceId` when the selected place is not in the filtered visible set. `serializePlacesState` returns a query string without a leading `?`, in that param order, and omits defaults so the default view serializes to `""`.
- `countPlaces` returns `Showing X of Y places` with singular `place` only when the total is 1.

### 3. `tests/places/places.test.ts` — prove the contract first
Why: TDD pins the schema and pure rules before any page depends on them.
Tests first:
- `WEB-PLACES-001: validates the 12 seeded places and rejects malformed records` — reads the real JSON through `validatePlaces`, checks the 12 entries validate and covers every invalid fixture class (missing/empty fields, wrong types, bad category, invalid coordinates, duplicate/bad ids, bad Google Maps hosts/schemes, bad website, duplicate tags, area slug collisions, multi-error aggregation).
- `WEB-PLACES-001: normalizes tags and trims fields without losing data` — proves normalization and returned values.
- `WEB-PLACES-003: searches across place text fields and excludes category from search` — proves all included fields, case-insensitivity, trimming and category exclusion (requirement record added with the UI in phase 3).
- `WEB-PLACES-003: filters by category, hierarchical area key and exact tag` — proves nested area prefix matching and combined filters (record added in phase 3).
- `WEB-PLACES-003: groups places by area, category and none in deterministic order` — proves nested headings/tree, non-empty category groups, labelless none group, sorting and count text (record added in phase 3).
- `WEB-PLACES-003: builds sorted hierarchical area options and stable area keys` — proves slug keys, labels, depths and counts (record added in phase 3).
- `WEB-PLACES-005: parses and serializes URL state with validation and omitted defaults` — proves all params, invalid values, default view, selection hidden by filters, parameter order and default omission (record added in phase 3).

Watch out: failures before implementation must be about missing behaviour, not broken test setup; use fixtures inside the test for invalid cases and the real JSON for the seed contract.

### 4. Requirements registry — add the area and `WEB-PLACES-001`
Why: Requirements must track what is actually proven without breaking the registry's all-implemented rule.
Also changes:
- Add `docs/requirements/places-page.md` with the area purpose/covers/code notes and one `WEB-PLACES-001` record (status `implemented` once its validation tests pass), with Code paths pointing at existing files (`src/data/places.json`, `src/lib/places.ts`) and Tests at `tests/places/places.test.ts`.
- Update `docs/requirements/index.md`: describe four areas, add the `places-page` row (code folders/code added now: `src/data/places.json`, `src/lib/places.ts`), add the `WEB-PLACES-001` bullet and links.
- Update `WEB-FRAME-007` limits to include `WEB-PLACES-001` (new requirement in scope).
- Leave `site-frame` requirement statements and existing tests unchanged in this phase.

## Decisions already made
- Initial `address` values are the readable locality lines from the lookup table — why: they are derived from verified coordinates, avoid guessed street addresses and match the analysis example; the user can refine them — rests on: analysis reference table and example record — reconsider if: the user wants street-level addresses for the seed data.
- Requirement records are added phase by phase rather than as planned placeholders — why: `tests/requirements/registry.test.ts` requires every requirement to be `implemented` and every Code path to exist, so planned records would break the suite between phases — rests on: `tests/requirements/registry.test.ts` checks for non-implemented ids and missing Code paths — reconsider if: the project changes its registry rule.
- `groupPlaces("none")` returns one labelless group — why: the client keeps one list-rendering path and simply omits a heading when the label is empty — rests on: analysis grouping description — reconsider if: a none-group view needs its own heading.
- Area keys use dot-joined slugs of country/city/suburb and validation rejects slug collisions under the same parent — why: query params stay readable and unambiguous without numeric ids — rests on: analysis schema and URL-state decisions — reconsider if: area names can collide in real added data.
- Search excludes category — why: the user's search/filter decision separates text search from the Category dropdown — rests on: analysis decisions — reconsider if: the user asks for category text search.

## Risks
- Seed URLs/pins are copied incorrectly from short links — handled by storing the resolved canonical URL path and pin (`!8m2!3d…!4d…`) coordinates from the verified table, then validating every URL/host and coordinate in tests.
- `Intl.Collator` ordering differs between server build and browser — handled by using the same explicit `"en"` collator options in the shared module and testing deterministic order.
- Slug/ID edge cases break URL state or area filtering — handled by `slugify`, collision checks and fixtures with diacritics/punctuation.
- Registry mismatch — handled by adding only `WEB-PLACES-001` now and updating index/links in the same step.

## Exit checks
- [x] The tests above pass.
- [x] The project's type check, lint, format check, tests and build pass.
- [x] Requirements updated and checked.
- [x] Review is clean.
