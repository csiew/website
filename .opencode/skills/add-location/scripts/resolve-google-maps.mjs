#!/usr/bin/env node

const MOBILE_USER_AGENT =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

const SHORTENER_HOSTS = new Set(["maps.app.goo.gl", "goo.gl"]);
const MAPS_HOSTS = new Set(["www.google.com", "google.com", "maps.google.com"]);

function usage() {
  return [
    "Resolve a Google Maps place link into canonical place data.",
    "",
    "Usage:",
    "  node .opencode/skills/add-location/scripts/resolve-google-maps.mjs <google-maps-url>",
    "",
    "Output: JSON with name, pin latitude/longitude, canonical URL and place ID.",
    "Short links (maps.app.goo.gl, goo.gl/maps) are resolved with a mobile Safari user agent.",
  ].join("\n");
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function parseInputUrl(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`Invalid URL: ${raw}`);
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("The Google Maps link must use http(s).");
  }

  const host = url.hostname.toLowerCase();
  if (!SHORTENER_HOSTS.has(host) && !MAPS_HOSTS.has(host)) {
    throw new Error(
      `Unsupported host "${url.hostname}". Expected maps.app.goo.gl, goo.gl/maps, www.google.com/maps, google.com/maps or maps.google.com.`
    );
  }

  if (host === "goo.gl" && !url.pathname.startsWith("/maps/")) {
    throw new Error('Old goo.gl links must start with "/maps/".');
  }

  return url;
}

async function resolveRedirects(url) {
  let response;
  try {
    response = await fetch(url.toString(), {
      redirect: "follow",
      headers: {
        "User-Agent": MOBILE_USER_AGENT,
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: AbortSignal.timeout(25_000),
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not resolve Google Maps link: ${detail}`, { cause: error });
  }

  await response.body?.cancel().catch(() => {});

  if (!response.ok) {
    throw new Error(`Google Maps returned HTTP ${response.status} while resolving the link.`);
  }

  return new URL(response.url);
}

function parsePlaceUrl(url) {
  const host = url.hostname.toLowerCase();
  const decodedPath = safeDecode(url.pathname);

  const nameMatch = decodedPath.match(/\/maps\/place\/([^/]+)/i);
  const name = nameMatch ? nameMatch[1].replace(/\+/g, " ").trim() : null;

  const pinMatch = decodedPath.match(
    /!8m2!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/
  );
  const latitude = pinMatch ? Number(pinMatch[1]) : null;
  const longitude = pinMatch ? Number(pinMatch[2]) : null;

  const viewportMatch = decodedPath.match(
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,[\d.]+z)?/
  );
  const viewportCenter = viewportMatch
    ? { latitude: Number(viewportMatch[1]), longitude: Number(viewportMatch[2]) }
    : null;

  const placeIdMatch = decodedPath.match(/!1s([^!?]+)/);
  const placeId = placeIdMatch ? placeIdMatch[1] : null;

  const canonicalHost = host === "goo.gl" ? host : "www.google.com";
  const canonicalUrl =
    nameMatch && host !== "goo.gl"
      ? `${url.protocol}//${canonicalHost}${url.pathname}`
      : null;

  return {
    name,
    latitude,
    longitude,
    viewportCenter,
    placeId,
    canonicalUrl,
  };
}

function assertValidCoordinates(latitude, longitude) {
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new Error("Resolved pin coordinates are missing or out of range.");
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("-h") || args.includes("--help")) {
    console.log(usage());
    return;
  }

  if (args.length !== 1) {
    throw new Error(`Expected exactly one Google Maps URL.\n\n${usage()}`);
  }

  const inputUrl = parseInputUrl(args[0]);
  const host = inputUrl.hostname.toLowerCase();
  const isShortLink = SHORTENER_HOSTS.has(host);
  let resolvedUrl = inputUrl;

  if (isShortLink || !/\/maps\/place\//i.test(inputUrl.pathname)) {
    resolvedUrl = await resolveRedirects(inputUrl);
  }

  let parsed = parsePlaceUrl(resolvedUrl);

  if (!parsed.name || parsed.latitude === null || parsed.longitude === null) {
    const redirectedUrl = await resolveRedirects(resolvedUrl);
    if (redirectedUrl.toString() !== resolvedUrl.toString()) {
      resolvedUrl = redirectedUrl;
      parsed = parsePlaceUrl(resolvedUrl);
    }
  }

  if (!parsed.name) {
    throw new Error(
      "Could not extract a place name from the resolved Google Maps URL. Ask the user for the full /maps/place/... link."
    );
  }

  if (parsed.latitude === null || parsed.longitude === null) {
    throw new Error(
      "Could not extract pin coordinates (!8m2!3d…!4d…) from the resolved Google Maps URL. Do not use the @lat,lng viewport centre as a substitute."
    );
  }

  assertValidCoordinates(parsed.latitude, parsed.longitude);

  if (!parsed.canonicalUrl) {
    throw new Error("Could not derive a canonical Google Maps place URL.");
  }

  console.log(
    JSON.stringify(
      {
        inputUrl: inputUrl.toString(),
        resolvedUrl: resolvedUrl.toString(),
        canonicalUrl: parsed.canonicalUrl,
        name: parsed.name,
        latitude: parsed.latitude,
        longitude: parsed.longitude,
        placeId: parsed.placeId,
        viewportCenter: parsed.viewportCenter,
      },
      null,
      2
    )
  );
}

main().catch((error) => {
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
