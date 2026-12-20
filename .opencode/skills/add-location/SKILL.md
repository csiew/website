---
name: Add Location
description: Add a new place to the /places directory from a Google Maps link, including resolving the link, extracting pin coordinates and canonical URL, looking up area and address fields, generating a location-free description in the existing style, updating src/data/places.json, and validating the result. Use whenever the user supplies a Google Maps link for a place, asks to add a restaurant, cafe, shop or attraction to Places, or asks to update place data.
---

# Add Location

Add one place at a time to `src/data/places.json` from a Google Maps link, following the existing schema and description style.

## Before editing

Read:
- `references/place-schema.md` for required fields, validation rules and glyph mappings.
- `references/description-style.md` for the description format and examples.

Rules:
- Edit only `src/data/places.json` unless the user asks for extra changes.
- Do not invent an address, category, cuisine, award or other fact. If a value is uncertain, ask the user or use a clearly generic description.
- Do not commit unless the user asks.
- Use the project root for commands.

## Workflow

### 1. Resolve the Google Maps link

Run from the project root:

```sh
node .opencode/skills/add-location/scripts/resolve-google-maps.mjs "<google-maps-url>"
```

The script resolves short links (`maps.app.goo.gl`, `goo.gl/maps`) with a mobile Safari user agent, then prints JSON:

```json
{
  "canonicalUrl": "https://www.google.com/maps/place/.../data=...",
  "name": "Place Name",
  "latitude": 5.4305721,
  "longitude": 100.3125374,
  "placeId": "0x...:0x...",
  "viewportCenter": { "latitude": 5.4305774, "longitude": 100.3099625 }
}
```

Use `latitude`/`longitude` from the pin (`!8m2!3d…!4d…`), never `viewportCenter` (`@lat,lng`). Use `canonicalUrl` as `googleMapsUrl`; it strips tracking parameters such as `entry`, `g_ep` and `skid`. Save the original Google Maps share link supplied for the place as `googleMapsShortUrl` and keep it unchanged. If the input is a full `www.google.com/maps/...` URL rather than a share link, ask the user for the Google Maps share link (Share → Copy link) before writing `googleMapsShortUrl`; do not substitute the full URL.

If the resolver fails:
- Try resolving the short link manually with a mobile Safari user agent through `curl -sS -L -A '<mobile Safari UA>' -o /dev/null -w '%{url_effective}\n' '<url>'`, then pass the resolved `/maps/place/...` URL to the script.
- If the place name or pin coordinates still cannot be found, ask the user for the full Google Maps place link or the missing details. Do not use the viewport centre as a pin location. Remember that a full Maps link cannot fill `googleMapsShortUrl`; ask for the share link as well.

### 2. Look up area and address

The resolved URL gives the place name and pin coordinates, not the full address. Use reverse geocoding or a public place listing to look up `country`, `city` and `suburb`, and verify them against the pin and place name. For example, OSM Photon reverse lookup:

```sh
curl -sS -A 'Mozilla/5.0' 'https://photon.komoot.io/reverse?lat=<latitude>&lon=<longitude>&limit=3'
```

For `address`, use the real street address shown by the Google Maps place listing, for example `321, Jalan Burma, Pulau Tikus, 10350 George Town, Pulau Pinang`. A locality/area line such as `Pulau Tikus, George Town, Penang, Malaysia` is no longer acceptable as an address. Verify the address against the Google Maps listing and do not invent it.

If you fetch Google Maps pages directly, batch requests and add polite delays; do not spam the site with rapid repeated requests.

Fill:
- `country`, `city`, `suburb` — non-empty names that slugify to usable keys. If there is no distinct suburb, use a recognised locality label such as `Melbourne CBD`.
- `address` — exact street address from the Google Maps place listing, including punctuation, unit/shop numbers and postcode.

Verify that `country`, `city` and `suburb` produce distinct area keys; two different names under the same parent cannot share a slug. If the lookup is ambiguous, confirm with the user before writing.

### 3. Choose the remaining fields

- `category`: `"eat"` for food/drink, `"visit"` for attractions, parks, shops or other places. Ask if unclear.
- `tags`: only obvious name/cuisine/type tags, trimmed lowercase, unique. An empty array is fine.
- `notes`: leave `""` unless the user provides a personal note.
- `website`: include only when provided or verified; omit otherwise.
- `id`: unique kebab-case slug of the place name, e.g. `katsuhon` or `old-quarter-pho-ly-quoc-su`. Check it does not already exist.

### 4. Generate the description

Follow `references/description-style.md`:
- One concise sentence ending with a period.
- Describe cuisine, type, specialty or character using verified facts.
- Do **not** repeat the suburb, city, state or country — the address covers location.
- Do not invent claims, signature dishes, awards or history.

Example: `A Japanese eatery serving crisp katsu, sandos and comforting classics.`

### 5. Update `src/data/places.json`

Read the current array, add the new object in the existing key order, preserve two-space indentation and the final newline, and do not reorder existing entries:

```json
{
  "id": "kebab-case-id",
  "name": "Place Name",
  "description": "A concise, location-free sentence about the place.",
  "category": "eat",
  "tags": ["obvious-tag"],
  "country": "Malaysia",
  "city": "George Town",
  "suburb": "Pulau Tikus",
  "address": "321, Jalan Burma, Pulau Tikus, 10350 George Town, Pulau Pinang",
  "latitude": 5.4305721,
  "longitude": 100.3125374,
  "googleMapsUrl": "https://www.google.com/maps/place/.../data=...",
  "googleMapsShortUrl": "https://maps.app.goo.gl/...",
  "notes": ""
}
```

Omit `website` when it is not known.

### 6. Validate

Run:

```sh
pnpm vitest run tests/places/places.test.ts
pnpm build
```

Fix any validation error (missing field, invalid URL/coordinates, duplicate id or tag, empty area slug, area slug collision, invalid description).

If the new place introduces a country or city without a glyph in `locationGroupGlyph` inside `src/lib/places.ts`, headings will render without a glyph. Report that to the user and ask whether to add a new glyph; do not silently invent a flag or tree glyph.

### 7. Report

Report the new record fields, the resolved canonical URL and original share link, the validation commands and their results, and any assumptions or follow-up questions (for example, a missing location glyph).
