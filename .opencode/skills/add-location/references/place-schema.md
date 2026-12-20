# Place schema reference

Defined by `validatePlaces` in `src/lib/places.ts` and stored as a top-level JSON array in `src/data/places.json`.

## Required shape

```json
{
  "id": "kebab-case-id",
  "name": "Place Name",
  "description": "One concise, location-free sentence.",
  "category": "eat",
  "tags": ["tag"],
  "country": "Malaysia",
  "city": "George Town",
  "suburb": "Pulau Tikus",
  "address": "321, Jalan Burma, Pulau Tikus, 10350 George Town, Pulau Pinang",
  "latitude": 5.4305721,
  "longitude": 100.3125374,
  "googleMapsUrl": "https://www.google.com/maps/place/...",
  "googleMapsShortUrl": "https://maps.app.goo.gl/...",
  "notes": "",
  "website": "https://example.com/"
}
```

`website` is optional; omit it when unknown. All other fields are required.

## Field rules

- `id`: unique kebab-case lowercase letters, digits and single hyphens (`^[a-z0-9]+(?:-[a-z0-9]+)*$`).
- `name`: trimmed non-empty string.
- `description`: trimmed non-empty string; shown in the sidebar list and map popup. Follow `description-style.md`; do not repeat location information.
- `category`: exactly `"eat"` or `"visit"`.
- `tags`: array of non-empty strings; stored trimmed and lower-cased; duplicates after normalisation are rejected. Empty array is allowed.
- `country`, `city`, `suburb`: trimmed non-empty strings. Their slugified forms must be non-empty, and two distinct names under the same parent cannot produce the same area key.
- `address`: trimmed non-empty real street address shown by the Google Maps place listing, e.g. `321, Jalan Burma, Pulau Tikus, 10350 George Town, Pulau Pinang`. A locality-only line such as `Pulau Tikus, George Town, Penang, Malaysia` is no longer acceptable. Verify against the Google Maps listing; do not invent it.
- `latitude`: finite number in `[-90, 90]`.
- `longitude`: finite number in `[-180, 180]`.
- `googleMapsUrl`: `https:` URL on `www.google.com` or `google.com` with a path starting `/maps/`, or on `maps.app.goo.gl`. Use the canonical resolved `/maps/place/...` URL with tracking query parameters removed.
- `googleMapsShortUrl`: required; the original Google Maps share link provided for the place, saved when resolving input. Trimmed non-empty `https:` URL on `maps.app.goo.gl` with a share-code path segment (e.g. `/abc123`), or on `goo.gl` with a `/maps/<code>` path.
- `notes`: string; `""` by default.
- `website`: optional; if present must be a non-empty `https:` URL.

Validation trims returned strings and lower-cases tags. Errors are aggregated in one `Error` listing every problem with the array index and id where available.

## Area keys and grouping

Area keys are dot-joined slugs of country, city and suburb, e.g. `malaysia.george-town.pulau-tikus`. `slugify` lower-cases, strips diacritics, replaces non-alphanumeric runs with `-` and trims hyphens. A name that slugifies to an empty string fails validation.

The list groups by country (`h2`) → city (`h3`) → suburb (`h4`) without extra indentation. Category grouping uses `Eat`/`Visit` (`h2`); `None` has no headings.

## Location group glyphs

`locationGroupGlyph(level, name)` in `src/lib/places.ts` maps known country/city names to shared glyph names in `src/lib/glyphs.ts`:

| Level | Name | Glyph |
| --- | --- | --- |
| country | Malaysia | `malaysia-flag` |
| country | Australia | `australia-flag` |
| city | George Town / Penang | `penang-tree` |
| city | Melbourne | `flinders-street-station` |

Suburb headings never show a glyph. Unknown names return `null`; for a new country/city, tell the user the heading will be text-only and ask whether to add a glyph separately.

## Related files

- Data: `src/data/places.json`
- Validation and grouping: `src/lib/places.ts`
- Rendering: `src/components/PlacesExplorer.astro`, `src/components/Glyph.astro`, `src/scripts/places.ts`, `src/styles/places.css`
- Data tests: `tests/places/places.test.ts`
- End-to-end tests: `tests/places/places.e2e.ts`
