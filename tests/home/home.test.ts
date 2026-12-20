import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ICON_STITCHES, LABEL_STITCHES } from "../../src/lib/embroidery-stitches";

const root = resolve(import.meta.dirname, "../..");
const read = (path: string) => {
  const file = resolve(root, path);
  return existsSync(file) ? readFileSync(file, "utf8") : "";
};
const exists = (path: string) => existsSync(resolve(root, path));

const STANZA_COPY = [
  "I'm Clarence Siew, a software engineer in Melbourne. I build web apps, services, and browser extensions. I also occasionally experiment with mobile and desktop apps and Linux distributions.",
  "I started coding at ten with Windows batch scripts. These days I spend my time exploring frontend architecture, making small technical obsessions useful, and learning through side projects.",
  "I grew up in sunny Penang, Malaysia, and now call Melbourne home. This site is where I collect what I've built and what I've learned along the way."
];

const PALETTE_HEX = [
  "#f2a7c3",
  "#f4d23c",
  "#3ba6dd",
  "#e0453f",
  "#6dbe4e",
  "#9c82e0",
  "#f06a2c",
  "#43c6ac"
];

const ALL_GLYPH_NAMES = [
  "browser-panel",
  "flask",
  "terminal",
  "archive",
  "flinders-street-station",
  "penang-island",
  "windows",
  "blocks",
  "brackets",
  "podcast",
  "markdown",
  "disc",
  "desktop",
  "phone",
  "note",
  "lost-page"
];

const HOME_KEY_TARGETS = [
  "Melbourne",
  "browser extensions",
  "experiment",
  "coding",
  "Penang",
  "collect"
];

function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
}

function articleMarkup(astro: string): string {
  const withoutScripts = astro
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[\s\S]*?<\/script>/gi, "");
  return withoutScripts.match(/<article\b[\s\S]*?<\/article>/i)?.[0] ?? "";
}

function visibleText(markup: string): string {
  return decodeEntities(markup.replace(/<[^>]*>/g, ""))
    .replace(/\s+/g, " ")
    .trim();
}

function cssRule(css: string, selector: string): string {
  const pattern = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`${pattern}\\s*\\{([^}]*)\\}`));
  return match?.[1] ?? "";
}

function cssHasDeclaration(rule: string, property: string, value: string): boolean {
  const normalize = (text: string) => text.replace(/\s+/g, " ").trim();
  const escaped = normalize(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*${escaped}\\s*(?:;|$)`).test(normalize(rule));
}

describe("home page requirements", () => {
  it("WEB-HOME-001: renders three prose stanzas with the approved copy and one visually hidden heading", () => {
    const home = read("src/components/Home.astro");
    const index = read("src/pages/index.astro");

    expect(home, "src/components/Home.astro exists").not.toBe("");
    expect(index, "src/pages/index.astro exists").not.toBe("");

    // index.astro wires Home into BaseLayout with the expected props.
    expect(index, "index imports Home from ../components/Home.astro").toMatch(
      /import\s+Home\s+from\s+["']\.\.\/components\/Home\.astro["']/
    );
    expect(index, "index renders <Home />").toMatch(/<Home\b[^>]*\/?>/);
    expect(index, 'index passes page="home"').toMatch(/\bpage\s*=\s*["']home["']/);
    expect(index, "index passes flushMain").toMatch(/\bflushMain\b/);
    expect(index, "index does not pass showShuffle").not.toMatch(/\bshowShuffle\b/);
    expect(index, "index does not reference AboutContent").not.toContain("AboutContent");
    expect(index, "index does not reference Outline").not.toContain("Outline");

    const article = articleMarkup(home);
    expect(article, "Home.astro contains an <article>").not.toBe("");

    const text = visibleText(article);
    let cursor = -1;
    for (const copy of STANZA_COPY) {
      const found = text.indexOf(copy);
      expect(found, `article contains approved copy in order: ${copy}`).toBeGreaterThan(cursor);
      cursor = found;
    }

    const stanzaMatches = home.replace(/<!--[\s\S]*?-->/g, "").match(/class\s*=\s*["'][^"']*\bhome-stanza\b[^"']*["']/g) ?? [];
    expect(stanzaMatches.length, "Home.astro has exactly 3 .home-stanza sections").toBe(3);

    const headings = article.match(/<h1\b[^>]*>/gi) ?? [];
    expect(headings.length, "article has exactly one <h1>").toBe(1);
    expect(headings[0], "h1 has class sr-only").toMatch(/\bclass\s*=\s*["'][^"']*\bsr-only\b[^"']*["']/);
    expect(article, "article contains the contact card section").toMatch(/\bid=["']contact["']/);

    expect(home, "Home.astro loads the bundled contact-card script").toMatch(
      /<script>\s*import\s+["']\.\.\/scripts\/home-contact["'];?\s*<\/script>/
    );
    expect(home, "Home.astro has no inline script blocks").not.toMatch(/<script\s+is:inline/);
    expect(home, "Home.astro has no data-shapes attribute").not.toContain("data-shapes");
  });

  it("WEB-HOME-002: places six word-adjacent glyphs in order and defines the shared glyph library", () => {
    const home = read("src/components/Home.astro");

    const glyphTags = home.match(/<Glyph\b[^>]*>/g) ?? [];
    expect(glyphTags.length, "Home.astro has exactly six <Glyph> occurrences").toBe(6);

    const glyphNames = [...home.matchAll(/<Glyph\s+name="([^"]+)"/g)].map((match) => match[1]);
    expect(glyphNames, "homepage glyph names in order").toEqual([
      "flinders-street-station",
      "browser-panel",
      "flask",
      "terminal",
      "penang-island",
      "archive"
    ]);

    for (const tag of glyphTags) {
      expect(tag, "home glyph has class home-glyph").toContain('class="home-glyph"');
    }

    expect((home.match(/class="home-key"/g) ?? []).length, "home-key count").toBe(6);
    expect((home.match(/class="home-key-start"/g) ?? []).length, "home-key-start count").toBe(0);

    const keyBlocks = home.match(/<span\b[^>]*class="home-key"[^>]*>[\s\S]*?<\/span>/g) ?? [];
    expect(keyBlocks.length, "six .home-key spans").toBe(6);
    keyBlocks.forEach((block, index) => {
      const inner = block
        .replace(/^<span\b[^>]*>/, "")
        .replace(/<\/span>$/, "")
        .trim();
      expect(inner, `key block ${index} begins with a Glyph`).toMatch(/^<Glyph\b/);
      expect(visibleText(block), `key block ${index} visible target text`).toBe(HOME_KEY_TARGETS[index]);
    });

    expect(home, "Home.astro has no sun glyph").not.toContain('name="sun"');

    const glyphs = read("src/lib/glyphs.ts");
    expect(glyphs, "src/lib/glyphs.ts exists").not.toBe("");
    expect(glyphs, "glyphs.ts exports GLYPH_NAMES").toMatch(/export\s+(?:const|let|var)\s+GLYPH_NAMES\b/);
    expect(glyphs, "glyphs.ts exports PROJECT_GLYPH_NAMES").toMatch(/export\s+(?:const|let|var)\s+PROJECT_GLYPH_NAMES\b/);
    expect(glyphs, "glyphs.ts exports GLYPHS").toMatch(/export\s+(?:const|let|var)\s+GLYPHS\b/);
    expect(glyphs, "glyphs.ts exports type GlyphName").toMatch(/export\s+type\s+GlyphName\b/);
    expect(glyphs, "glyphs.ts exports type ProjectGlyphName").toMatch(/export\s+type\s+ProjectGlyphName\b/);

    for (const name of ALL_GLYPH_NAMES) {
      expect(glyphs, `glyphs.ts contains ${name}`).toContain(name);
    }
    expect(glyphs, "glyphs.ts contains new flinders-street-station glyph").toContain("flinders-street-station");
    expect(glyphs, "glyphs.ts contains new penang-island glyph").toContain("penang-island");
    expect(glyphs, "glyphs.ts has no sun glyph definition").not.toMatch(/\bsun\s*:/);

    const homeCss = read("src/styles/home.css");
    expect(homeCss, "home.css keeps .home-key nowrap").toMatch(/\.home-key\s*\{[^}]*white-space:\s*nowrap/s);
    expect(homeCss, "home.css has no .home-key-start").not.toContain(".home-key-start");
    expect(homeCss, "home.css sizes .home-glyph in em").toMatch(/\.home-glyph\s*\{[^}]*0\.8em/s);
    expect(homeCss, "home.css has no 14.2vw poster sizing").not.toContain("14.2vw");
    expect(read("src/styles/main.css"), "main.css defines clamp-based --display-size").toContain(
      "--display-size: clamp(1.4rem, 2.5vw, 2.4rem);"
    );

    expect(glyphs, "glyphs.ts uses glyph-yellow helper class").toContain("glyph-yellow");
    const helperClasses = new Set(glyphs.match(/\bglyph-(?:ink|paper|yellow|blue|orange|pink|teal|purple|green|red)\b/g) ?? []);
    expect(helperClasses.size, "glyphs.ts uses several palette helper classes").toBeGreaterThanOrEqual(5);

    for (const hex of PALETTE_HEX) {
      expect(glyphs.toLowerCase(), `glyphs.ts does not hardcode ${hex}`).not.toContain(hex.toLowerCase());
    }

    const glyphComponent = read("src/components/Glyph.astro");
    expect(glyphComponent, "src/components/Glyph.astro exists").not.toBe("");
    expect(glyphComponent, "Glyph.astro imports from ../lib/glyphs").toContain("../lib/glyphs");
    expect(glyphComponent, "Glyph.astro uses GLYPHS").toContain("GLYPHS");
    expect(glyphComponent, "Glyph.astro declares GlyphName").toContain("GlyphName");
    for (const snippet of [
      "data-glyph={name}",
      'viewBox="0 0 24 24"',
      'aria-hidden="true"',
      'focusable="false"',
      "glyph",
      "set:html={GLYPHS[name]}"
    ]) {
      expect(glyphComponent, `Glyph.astro contains ${snippet}`).toContain(snippet);
    }

    expect(exists("src/components/ShapeGlyph.astro"), "ShapeGlyph.astro is removed").toBe(false);
    expect(exists("src/lib/shapes.ts"), "src/lib/shapes.ts is removed").toBe(false);
    expect(exists("src/scripts/home-shapes.ts"), "src/scripts/home-shapes.ts is removed").toBe(false);
  });

  it("WEB-HOME-003: renders the homepage statically without shuffle", () => {
    const home = read("src/components/Home.astro");
    const footer = read("src/components/SiteFooter.astro");
    const layout = read("src/layouts/BaseLayout.astro");
    const index = read("src/pages/index.astro");
    const contactScript = read("src/scripts/home-contact.ts");

    expect(home).toContain("import \"../scripts/home-contact\";");
    expect(home).not.toMatch(/<script\s+is:inline/);
    expect(home).not.toContain("home-shapes");
    expect(home).not.toContain("data-shapes");
    expect(home).not.toContain("data-shape-shuffle");
    expect(contactScript, "contact-card script exists").not.toBe("");
    expect(contactScript, "contact-card script draws stitch paths").toContain("data-stitch");
    expect(contactScript, "contact-card script queries the data-stitch selector").toContain(
      "[data-stitch]"
    );
    expect(contactScript, "contact-card script no longer draws cord wraps").not.toContain("data-cord-wrap");
    expect(contactScript, "contact-card script is decorative only").not.toMatch(
      /shuffle|localStorage|sessionStorage|home-shapes/i
    );
    expect(contactScript, "contact-card script imports the pure stitch border builder").toMatch(
      /import\s*\{[^}]*\bbuildStitchBorderPaths\b[^}]*\}\s*from\s*["']\.\.\/lib\/craft\/stitching(?:\.ts)?["']/
    );
    expect(contactScript, "contact-card script calls the stitch border builder").toContain(
      "buildStitchBorderPaths("
    );
    expect(contactScript, "contact-card script writes data-stitch-layer paths").toContain(
      "[data-stitch-layer]"
    );
    expect(contactScript, "contact-card script observes host resizes").toContain("ResizeObserver");
    expect(contactScript, "contact-card script reapplies stitches after fonts are ready").toContain(
      "document.fonts?.ready"
    );
    expect(contactScript, "contact-card script reapplies stitches once fonts resolve").toContain(
      "document.fonts.ready.then"
    );
    expect(contactScript, "contact-card script has no local RNG").not.toMatch(
      /function\s+createRng\b/
    );
    expect(contactScript, "contact-card script does not import the shared RNG directly").not.toMatch(
      /from\s*["'][^"']*\/rng(?:\.ts)?["']/
    );
    expect(contactScript, "contact-card script has no local stitch sampling geometry").not.toMatch(
      /\bfunction\s+sample\b|\bconst\s+sample\s*=|segs\.push\(|Math\.PI\s*\/\s*2\)\s*\*\s*rr/
    );

    for (const [file, content] of [
      ["src/components/SiteFooter.astro", footer],
      ["src/layouts/BaseLayout.astro", layout],
      ["src/pages/index.astro", index]
    ] as const) {
      expect(content, `${file} does not contain showShuffle`).not.toContain("showShuffle");
      expect(content, `${file} does not contain data-shape-shuffle`).not.toContain("data-shape-shuffle");
      expect(content, `${file} does not contain Shuffle shapes`).not.toContain("Shuffle shapes");
      expect(content, `${file} does not contain shuffle-shapes`).not.toContain("shuffle-shapes");
    }
  });

  it("WEB-HOME-005: renders the hybrid leather contact card with digitally embroidered external links", () => {
    const home = read("src/components/Home.astro");
    const homeCss = read("src/styles/home.css");
    const stitchBorder = read("src/components/StitchBorder.astro");
    const contactScript = read("src/scripts/home-contact.ts");
    const stitchingTypes = read("src/lib/craft/stitching/types.ts");
    const stitchingLayers = read("src/lib/craft/stitching/layers.ts");
    const stitchingBorder = read("src/lib/craft/stitching/border.ts");
    const stitchingIndex = read("src/lib/craft/stitching/index.ts");
    const stitchingCss = read("src/styles/stitching.css");
    const icons = read("src/lib/contact-icons.ts");
    const icon = read("src/components/ContactIcon.astro");
    const label = read("src/components/StitchedLabel.astro");
    const embroideryComponent = read("src/components/Embroidery.astro");
    const embroideryDefs = read("src/components/EmbroideryDefs.astro");
    const embroideryPalette = read("src/lib/craft/embroidery/palette.ts");
    const embroideryRender = read("src/lib/craft/embroidery/render.ts");
    const embroideryTypes = read("src/lib/craft/embroidery/types.ts");
    const embroideryRecipes = read("src/lib/craft/embroidery/recipes.ts");
    const embroideryArtwork = read("src/lib/craft/embroidery/artwork.ts");
    const embroideryFields = read("src/lib/craft/embroidery/fields.ts");
    const embroideryStyles = read("src/lib/craft/embroidery/styles.ts");
    const embroideryMask = read("src/lib/craft/embroidery/mask.ts");
    const embroideryDigitize = read("src/lib/craft/embroidery/digitize.ts");
    const embroideryStitches = read("src/lib/embroidery-stitches.ts");
    const leatherNoise = read("src/lib/craft/textures/noise.ts");
    const leatherManifest = read("src/lib/craft/textures/leather.ts");
    const leatherRender = read("src/lib/craft/textures/leather-render.ts");
    const leatherTexturesIndex = read("src/lib/craft/textures/index.ts");
    const surfacesCss = read("src/styles/surfaces.css");
    const baseLayout = read("src/layouts/BaseLayout.astro");
    const leatherGenerator = read("scripts/generate-leather-textures.mjs");
    const textureGenerator = read("scripts/lib/generate-textures.mjs");
    const embroideryGenerator = read("scripts/generate-embroidery.mjs");
    const contactNames = ["LinkedIn", "GitHub", "Mastodon", "Bluesky", "Threads", "Instagram"];
    const threadPalette = ["#b69f78", "#c7b28b", "#d8c4a1", "#e9dcc0", "#f6ebd6", "#fff9ed"];

    expect(home).toMatch(/import\s*\{\s*CONTACT_LINKS\s*\}\s*from\s*["']\.\.\/lib\/contact["']/);
    expect(home).toContain("import ContactIcon from \"./ContactIcon.astro\"");
    expect(home).toContain("import StitchedLabel from \"./StitchedLabel.astro\"");
    expect(home).toContain("import StitchBorder from \"./StitchBorder.astro\"");
    expect(home, "Home.astro imports leatherSurfaceVars from the craft texture library").toMatch(
      /import\s*\{[^}]*\bleatherSurfaceVars\b[^}]*\}\s*from\s*["']\.\.\/lib\/craft\/textures(?:\/leather)?(?:\.ts)?["']/
    );
    expect(home, "Home.astro imports LEATHER_TILES from the craft texture library").toMatch(
      /import\s*\{[^}]*\bLEATHER_TILES\b[^}]*\}\s*from\s*["']\.\.\/lib\/craft\/textures(?:\/leather)?(?:\.ts)?["']/
    );
    expect(home, "Home.astro derives the tile stitch seed from LEATHER_TILES descriptor").toMatch(
      /LEATHER_TILES\s*\[\s*index\s*\]\s*\??\.\s*recipe\s*\??\.\s*seed/
    );
    expect(
      home,
      "Home.astro no longer duplicates the tile seed expression index + 2"
    ).not.toContain("index + 2");
    expect(home, "Home.astro no longer imports the removed leather helper").not.toMatch(
      /from\s*["']\.\.\/lib\/leather["']/
    );
    expect(home, "Home.astro creates card leather vars from the manifest").toMatch(
      /leatherSurfaceVars\(\s*\{\s*kind:\s*["']card["']\s*\}\s*\)/
    );
    expect(home, "Home.astro creates tile leather vars by contact link index").toMatch(
      /leatherSurfaceVars\(\s*\{\s*kind:\s*["']tile["'],\s*index(?:\s*:\s*index)?\s*\}\s*\)/
    );

    for (const snippet of [
      'id="contact"',
      "<h2 id=\"home-contact-title\" class=\"home-contact-card-title\">Contact</h2>",
      "CONTACT_LINKS.map",
      'target="_blank"',
      'rel="noreferrer"',
      "aria-label={`${link.title} (external link)`}",
      "<StitchBorder inset={8} seed={1} />",
      "<StitchBorder inset={8} seed={seed} />",
      "<ContactIcon name={link.title} class=\"home-contact-icon\" />",
      "<StitchedLabel text={link.title} />"
    ]) {
      expect(home, `Home.astro contains ${snippet}`).toContain(snippet);
    }

    const contactCardTag = home.match(/<section\b[^>]*\bid=["']contact["'][^>]*>/)?.[0] ?? "";
    expect(contactCardTag, "Home.astro renders the contact card section").not.toBe("");
    const contactCardClasses =
      contactCardTag.match(/\bclass\s*=\s*["']([^"']*)["']/)?.[1].split(/\s+/).filter(Boolean) ?? [];
    for (const className of ["home-contact-card", "leather-piece", "leather-piece--card"]) {
      expect(contactCardClasses, `contact card has class ${className}`).toContain(className);
    }

    const contactLinkTags = home.match(/<a\b[^>]*>/g) ?? [];
    expect(contactLinkTags.length, "Home.astro renders contact link anchors").toBeGreaterThan(0);
    const tileLinkClasses = contactLinkTags
      .map((tag) => tag.match(/\bclass\s*=\s*["']([^"']*)["']/)?.[1].split(/\s+/).filter(Boolean) ?? [])
      .find((classes) => classes.includes("leather-piece--tile"));
    expect(tileLinkClasses, "contact link uses the shared tile leather surface classes").toBeDefined();
    expect(tileLinkClasses, "contact tile has leather-piece").toContain("leather-piece");
    expect(tileLinkClasses, "contact tile has leather-piece--tile").toContain("leather-piece--tile");

    for (const name of contactNames) {
      expect(icons, `contact-icons.ts defines ${name}`).toContain(`${name}:`);
    }
    expect(icons.match(/kind:\s*"cord",\s*cord:/g)?.length, "one cord icon").toBe(1);
    expect(icons, "cord icon stores a structured dot").toMatch(
      /dot:\s*\{\s*cx:\s*17\.4,\s*cy:\s*8\.1,\s*r:\s*1\.5\s*\}/
    );
    expect(icons).not.toContain("colour:");

    expect(exists("src/lib/embroidery.ts"), "old src/lib/embroidery.ts is removed").toBe(false);

    expect(embroideryPalette, "shared palette exports the sheen tones").toMatch(
      /export\s+const\s+THREAD_SHEEN_TONES\b/
    );
    for (const hex of threadPalette) {
      expect(embroideryPalette, `shared palette defines ${hex}`).toContain(hex);
    }
    expect(embroideryPalette, "shared thread base colour derives from the sheen palette").toMatch(
      /\bTHREAD\b[^=\n]*=\s*THREAD_SHEEN_TONES\[3\]/
    );
    for (const [name, hex] of [
      ["THREAD_UNDERLAY", "#b39d77"],
      ["THREAD_SHADOW", "#5b4527"],
      ["THREAD_HIGHLIGHT", "#fff7e4"],
      ["EMBROIDERY_CAST_SHADOW", "#241608"]
    ] as const) {
      expect(embroideryPalette, `shared palette defines ${name}`).toMatch(
        new RegExp(`export\\s+const\\s+${name}\\b[^=\\n]*=\\s*["']${hex}["']`)
      );
    }
    expect(embroideryPalette, "shared palette exports embroideryIds").toMatch(
      /export\s+function\s+embroideryIds\b/
    );

    expect(embroideryRender, "shared renderer defines the embroidery layer spec").toMatch(
      /export\s+function\s+embroideryLayerSpec\b/
    );
    expect(embroideryRender, "shared renderer defines silhouette constants").toContain(
      "EMBROIDERY_SILHOUETTE"
    );
    expect(embroideryRender, "shared renderer uses the shared shadow colour").toContain("THREAD_SHADOW");
    expect(embroideryRender, "shared renderer uses the shared highlight colour").toContain("THREAD_HIGHLIGHT");
    expect(embroideryRender, "shared renderer uses the shared cast shadow colour").toContain(
      "EMBROIDERY_CAST_SHADOW"
    );
    for (const constant of ["0.38", "0.65", "0.85", "0.34", "0.16 0.22", "-0.14 -0.19"]) {
      expect(embroideryRender, `shared layer spec keeps ${constant}`).toContain(constant);
    }

    expect(embroideryTypes, "shared embroidery types define tones").toMatch(
      /export\s+type\s+EmbroideryTone\b/
    );
    expect(embroideryTypes, "shared embroidery types define stitches").toMatch(
      /export\s+type\s+EmbroideryStitches\b/
    );
    expect(embroideryTypes, "shared embroidery types define silhouettes").toMatch(
      /export\s+type\s+EmbroiderySilhouette\b/
    );
    expect(embroideryTypes, "shared embroidery types define artworks").toMatch(
      /export\s+type\s+EmbroideryArtwork\b/
    );
    expect(embroideryTypes, "shared embroidery types define masks").toMatch(
      /export\s+type\s+EmbroideryMask\b/
    );

    expect(embroideryDefs, "shared embroidery blur definition").toContain("embroideryIds");
    expect(embroideryDefs, "EmbroideryDefs imports embroideryIds from the craft palette").toMatch(
      /import\s*\{[^}]*\bembroideryIds\b[^}]*\}\s*from\s*["']\.\.\/lib\/craft\/embroidery\/palette(?:\.ts)?["']/
    );
    expect(embroideryDefs, "no pattern fill definitions remain").not.toContain("<pattern");

    expect(embroideryComponent, "shared Embroidery.astro exists").not.toBe("");
    expect(embroideryComponent, "shared renderer consumes the layer spec").toContain("embroideryLayerSpec");
    expect(embroideryComponent, "shared renderer consumes artwork descriptors").toContain("artwork");
    expect(embroideryComponent, "shared renderer consumes EmbroideryArtwork").toContain("EmbroideryArtwork");
    expect(embroideryComponent, "shared renderer derives its viewBox from artwork.view").toContain(
      "artwork.view"
    );
    expect(embroideryComponent, "shared renderer renders the cord dot as a circle").toContain("<circle");
    expect(embroideryComponent, "shared renderer no longer renders a dot path").not.toContain("dotPath");
    expect(embroideryComponent, "shared renderer reads the craft palette").toContain(
      "../lib/craft/embroidery/palette"
    );
    expect(embroideryComponent, "shared renderer reads the craft render module").toContain(
      "../lib/craft/embroidery/render"
    );
    expect(embroideryComponent, "shared renderer reads the craft types").toContain(
      "../lib/craft/embroidery/types"
    );
    expect(embroideryComponent, "shared renderer uses the silhouette constants").toContain(
      "EMBROIDERY_SILHOUETTE"
    );
    expect(embroideryComponent, "shared renderer draws thread underlay").toContain("THREAD_UNDERLAY");
    expect(embroideryComponent, "shared renderer uses shared embroidery filter definitions").toContain(
      "EmbroideryDefs"
    );
    for (const className of [
      "embroidery-stitches",
      "embroidery-shadow",
      "embroidery-thread",
      "embroidery-highlight"
    ]) {
      expect(embroideryComponent, `shared renderer renders .${className}`).toContain(className);
    }
    expect(embroideryComponent, "shared renderer renders sheen tone groups").toContain("tones.map");
    expect(embroideryComponent, "shared renderer is decorative").toContain('aria-hidden="true"');
    expect(embroideryComponent, "shared renderer is not focusable").toContain('focusable="false"');
    expect(embroideryComponent, "shared renderer exposes a viewBox").toContain("viewBox");
    expect(embroideryComponent, "shared renderer forwards data attributes").toContain("dataAttributes");
    expect(embroideryComponent, "shared renderer handles fill silhouettes").toContain('"fill"');
    expect(embroideryComponent, "shared renderer handles cord silhouettes").toContain('"cord"');
    expect(embroideryComponent, "shared renderer handles text silhouettes").toContain('"text"');
    expect(embroideryComponent, "shared renderer does not use pattern fills").not.toContain("<pattern");
    expect(embroideryComponent, "shared renderer does not clip to vector masks").not.toContain("clipPath");

    expect(icon, "icons resolve their artwork descriptor").toContain("contactIconArtwork");
    expect(icon, "icons load generated stitch digitisation").toContain("ICON_STITCHES");
    expect(icon, "icons no longer parse raw contact icon data").not.toContain("CONTACT_ICONS");
    expect(icon, "icons delegate to the shared Embroidery renderer").toMatch(
      /import\s+Embroidery\s+from\s+["']\.\/Embroidery\.astro["']/
    );
    expect(icon, "icons render the shared Embroidery component").toMatch(/<Embroidery\b/);
    expect(icon, "icons expose their name as data").toContain("data-contact-icon");
    expect(label, "labels resolve their artwork descriptor").toContain("contactLabelArtwork");
    expect(label, "labels load generated stitch digitisation").toContain("LABEL_STITCHES");
    expect(label, "labels delegate to the shared Embroidery renderer").toMatch(
      /import\s+Embroidery\s+from\s+["']\.\/Embroidery\.astro["']/
    );
    expect(label, "labels render the shared Embroidery component").toMatch(/<Embroidery\b/);
    expect(label, "labels expose their text as data").toContain("data-contact-label");

    for (const [file, wrapper] of [
      ["src/components/ContactIcon.astro", icon],
      ["src/components/StitchedLabel.astro", label]
    ] as const) {
      expect(wrapper, `${file} does not import the removed embroidery helper`).not.toMatch(
        /from\s+["']\.\.\/lib\/embroidery["']/
      );
      expect(wrapper, `${file} does not hardcode a viewBox`).not.toContain("viewBox");
      expect(wrapper, `${file} does not own label layout x`).not.toMatch(/\b21\b/);
      expect(wrapper, `${file} does not own label layout y`).not.toContain("7.05");
      expect(wrapper, `${file} does not own label layout font size`).not.toContain("7.4");
      expect(wrapper, `${file} does not duplicate the defs`).not.toContain("EmbroideryDefs");
      expect(wrapper, `${file} does not duplicate palette constants`).not.toMatch(/\bTHREAD(?:_[A-Z]+)?\b/);
      expect(wrapper, `${file} does not duplicate the layer stack`).not.toContain("data.tones.map");
      for (const layerClass of ["embroidery-shadow", "embroidery-highlight", "embroidery-thread"]) {
        expect(wrapper, `${file} does not duplicate .${layerClass}`).not.toContain(layerClass);
      }
      expect(wrapper, `${file} does not use pattern fills`).not.toContain("<pattern");
      expect(wrapper, `${file} does not clip to vector masks`).not.toContain("clipPath");
    }

    expect(embroideryRecipes, "recipes define satin columns").toMatch(/style:\s*["']satin["']/);
    expect(embroideryRecipes, "recipes define tatami fills").toMatch(/style:\s*["']tatami["']/);
    expect(embroideryRecipes, "recipes follow contour normals").toMatch(/field:\s*["']normal["']/);
    expect(embroideryRecipes, "recipes use a wave fill field").toMatch(/field:\s*["']wave["']/);
    expect(embroideryRecipes, "recipes use a concentric fill field").toMatch(
      /field:\s*["']concentric["']/
    );
    expect(embroideryRecipes, "recipes use a radial wing field").toMatch(/field:\s*["']radial["']/);
    expect(embroideryRecipes, "recipes export the icon recipes").toMatch(
      /export\s+const\s+ICON_EMBROIDERY_RECIPES\b/
    );
    expect(embroideryRecipes, "recipes export label defaults").toMatch(
      /export\s+const\s+LABEL_EMBROIDERY_RECIPE\b/
    );
    expect(embroideryRecipes, "recipes export labelRecipe").toMatch(
      /export\s+function\s+labelRecipe\b/
    );

    expect(embroideryFields, "direction field registry exists").toMatch(
      /export\s+const\s+DIRECTION_FIELDS\b/
    );
    for (const field of ["normal", "wave", "concentric", "radial"]) {
      expect(embroideryFields, `direction field registry includes ${field}`).toContain(field);
    }
    expect(embroideryStyles, "stitch style registry exists").toMatch(
      /export\s+const\s+STITCH_STYLES\b/
    );
    for (const style of ["satin", "tatami"]) {
      expect(embroideryStyles, `stitch style registry includes ${style}`).toContain(style);
    }

    expect(embroideryArtwork, "artwork owns the label layout").toMatch(
      /export\s+const\s+LABEL_LAYOUT\b/
    );
    expect(embroideryArtwork, "artwork owns the label font family").toContain("Miranda Sans");
    expect(embroideryArtwork, "artwork owns the font path constant").toMatch(
      /export\s+const\s+MIRANDA_SANS_FONT_PATH\b/
    );
    expect(embroideryArtwork, "artwork points at the Miranda Sans font file").toContain(
      "public/fonts/miranda-sans-var.woff2"
    );
    expect(embroideryArtwork, "old Inter Tight mask font is removed").not.toContain(
      "inter-tight-800.woff2"
    );
    expect(embroideryArtwork, "artwork exports icon artwork descriptors").toMatch(
      /export\s+const\s+CONTACT_ICON_ARTWORKS\b/
    );
    expect(embroideryArtwork, "artwork exports label artwork descriptors").toMatch(
      /export\s+const\s+CONTACT_LABEL_ARTWORKS\b/
    );

    expect(embroideryMask, "mask builder exports embroideryMaskSvg").toMatch(
      /export\s+function\s+embroideryMaskSvg\b/
    );
    expect(embroideryMask, "mask builder renders cord dot circles").toContain("<circle");
    expect(embroideryMask, "mask builder renders label text").toContain("<text");
    expect(embroideryMask, "mask builder embeds the mask font").toContain("@font-face");
    expect(embroideryMask, "mask builder accepts font bytes from the caller").toContain("fontBase64");

    expect(embroideryDigitize, "digitizer exports digitizeEmbroidery").toMatch(
      /export\s+function\s+digitizeEmbroidery\b/
    );
    expect(embroideryDigitize, "digitizer exports computeField").toMatch(
      /export\s+function\s+computeField\b/
    );
    expect(embroideryDigitize, "digitizer uses the shared RNG").toMatch(
      /import\s+\{[^}]*\bcreateRng\b[^}]*\}\s+from\s+["'][^"']*\/rng(?:\.ts)?["']/
    );
    expect(embroideryDigitize, "digitizer uses the shared sheen palette").toMatch(
      /import\s+\{[^}]*\bTHREAD_SHEEN_TONES\b[^}]*\}\s+from\s+["']\.\/palette(?:\.ts)?["']/
    );
    expect(embroideryDigitize, "digitizer dispatches through the direction fields").toContain(
      "DIRECTION_FIELDS"
    );
    expect(embroideryDigitize, "digitizer dispatches through the stitch styles").toContain(
      "STITCH_STYLES"
    );

    expect(embroideryGenerator, "embroidery generator imports artwork descriptors").toMatch(
      /import\s+\{[^}]*\b(?:CONTACT_ICON_ARTWORKS|CONTACT_LABEL_ARTWORKS)\b[^}]*\}\s+from\s+["']\.\.\/src\/lib\/craft\/embroidery\/artwork(?:\.ts)?["']/
    );
    expect(embroideryGenerator, "embroidery generator imports the mask builder").toMatch(
      /import\s+\{[^}]*\bembroideryMaskSvg\b[^}]*\}\s+from\s+["']\.\.\/src\/lib\/craft\/embroidery\/mask(?:\.ts)?["']/
    );
    expect(embroideryGenerator, "embroidery generator imports the digitizer").toMatch(
      /import\s+\{[^}]*\bdigitizeEmbroidery\b[^}]*\}\s+from\s+["']\.\.\/src\/lib\/craft\/embroidery\/digitize(?:\.ts)?["']/
    );
    expect(embroideryGenerator, "embroidery generator imports the shared layer spec").toMatch(
      /import\s+\{[^}]*\bembroideryLayerSpec\b[^}]*\}\s+from\s+["']\.\.\/src\/lib\/craft\/embroidery\/render(?:\.ts)?["']/
    );
    expect(embroideryGenerator, "embroidery generator reads the font path from artwork").toContain(
      "MIRANDA_SANS_FONT_PATH"
    );
    expect(embroideryGenerator, "embroidery generator reads the font file").toContain("readFileSync");
    expect(embroideryGenerator, "embroidery generator does not hardcode the font file path").not.toContain(
      "public/fonts/miranda-sans-var.woff2"
    );
    expect(embroideryGenerator, "embroidery generator no longer scrapes contact icon source").not.toContain(
      "ICON_SOURCE"
    );
    expect(embroideryGenerator, "embroidery generator no longer scrapes contact source").not.toContain(
      "CONTACT_SOURCE"
    );
    expect(embroideryGenerator, "embroidery generator no longer parses source with matchAll").not.toContain(
      "matchAll"
    );
    expect(embroideryGenerator, "embroidery generator does not read contact source files").not.toMatch(
      /["']src\/lib\/contact(?:-icons)?\.ts["']/
    );
    expect(embroideryGenerator, "embroidery generator no longer declares a local tone palette").not.toMatch(
      /const\s+TONES\s*=\s*\[/
    );
    expect(embroideryGenerator, "embroidery generator no longer defines a local RNG").not.toMatch(
      /function\s+createRng\b/
    );
    expect(embroideryGenerator, "embroidery generator no longer defines a local distance field").not.toMatch(
      /function\s+computeField\b/
    );
    expect(embroideryGenerator, "embroidery generator no longer defines local icon masks").not.toMatch(
      /function\s+iconMaskSvg\b/
    );
    expect(embroideryGenerator, "embroidery generator no longer defines local label masks").not.toMatch(
      /function\s+labelMaskSvg\b/
    );
    expect(embroideryGenerator, "embroidery generator writes generated stitches").toContain(
      "src/lib/embroidery-stitches.ts"
    );
    expect(embroideryGenerator, "embroidery generator keeps optional preview rendering").toContain(
      "EMBROIDERY_PREVIEW"
    );
    expect(exists("src/lib/leather.ts"), "old src/lib/leather.ts is removed").toBe(false);

    expect(leatherNoise, "src/lib/craft/textures/noise.ts exists").not.toBe("");
    for (const fn of ["hash2", "valueNoise", "fbm", "worley", "smoothstep", "clamp01"]) {
      expect(leatherNoise, `noise.ts exports ${fn}`).toMatch(
        new RegExp(`export\\s+(?:function|const|let)\\s+${fn}\\b`)
      );
    }

    expect(leatherManifest, "src/lib/craft/textures/leather.ts exists").not.toBe("");
    expect(leatherManifest, "leather manifest imports CONTACT_LINKS from the contact data module").toMatch(
      /import\s*\{[^}]*\bCONTACT_LINKS\b[^}]*\}\s*from\s*["']\.\.\/\.\.\/contact(?:\.ts)?["']/
    );
    expect(leatherManifest, "leather manifest exports LEATHER_CARD").toMatch(
      /export\s+const\s+LEATHER_CARD\b/
    );
    expect(leatherManifest, "leather manifest exports LEATHER_TILES").toMatch(
      /export\s+const\s+LEATHER_TILES\b/
    );
    expect(leatherManifest, "leather tiles are derived from contact links").toMatch(
      /LEATHER_TILES[\s\S]{0,240}CONTACT_LINKS/
    );
    expect(leatherManifest, "leather manifest does not hardcode the tile seed list").not.toMatch(
      /\[\s*2\s*,\s*3\s*,\s*4\s*,\s*5\s*,\s*6\s*,\s*7\s*\]/
    );
    expect(leatherManifest, "leather manifest exports LEATHER_TEXTURES").toMatch(
      /export\s+const\s+LEATHER_TEXTURES\b/
    );
    for (const fn of ["leatherSurfaceVars", "leatherCardVars", "leatherTileVars"]) {
      expect(leatherManifest, `leather manifest exports ${fn}`).toMatch(
        new RegExp(`export\\s+(?:function|const|let)\\s+${fn}\\b`)
      );
    }
    expect(leatherManifest, "leather manifest defines the card texture filename").toContain(
      "leather-card.webp"
    );
    expect(leatherManifest, "leather manifest defines the seeded tile texture template").toContain(
      "leather-tile-${seed}.webp"
    );
    expect(leatherManifest, "leather helper emits CSS texture custom properties").toContain(
      "--leather-texture:url("
    );
    expect(leatherManifest, "leather helper emits tile geometry custom properties").toContain(
      "--tile-tilt:"
    );
    expect(leatherManifest, "leather helper emits tile radius custom properties").toContain(
      "--tile-radius:"
    );
    expect(leatherManifest, "inline SVG leather recipes are removed").not.toMatch(
      /mottleSvg|creasesSvg|sheenSvg/
    );

    expect(leatherRender, "src/lib/craft/textures/leather-render.ts exists").not.toBe("");
    expect(leatherRender, "leather renderer exports renderLeatherTexture").toMatch(
      /export\s+(?:function|const|let)\s+renderLeatherTexture\b/
    );
    expect(leatherRender, "leather renderer uses the shared RNG").toMatch(
      /import\s*\{[^}]*\bcreateRng\b[^}]*\}\s*from\s*["']\.\.\/\.\.\/rng(?:\.ts)?["']/
    );
    expect(leatherRender, "leather renderer reads shared noise helpers").toMatch(
      /import\s*\{[^}]*\}\s*from\s*["']\.\/noise(?:\.ts)?["']/
    );
    expect(leatherRender, "leather renderer contains cellular grain logic").toContain("worley");
    expect(leatherRender, "leather renderer contains crease stamping logic").toContain("stampCrease");
    expect(leatherRender, "leather renderer is pure and does not import sharp").not.toMatch(
      /from\s+["']sharp["']/
    );
    expect(leatherRender, "leather renderer does not touch the filesystem").not.toMatch(
      /from\s+["'](?:node:)?fs(?:\/promises)?["']/
    );

    expect(leatherTexturesIndex, "src/lib/craft/textures/index.ts exists").not.toBe("");
    for (const moduleName of ["noise", "leather", "leather-render"]) {
      expect(leatherTexturesIndex, `textures index re-exports ./${moduleName}`).toMatch(
        new RegExp(`from\\s+["']\\./${moduleName}(?:\\.ts)?["']`)
      );
    }

    expect(leatherGenerator, "leather generator imports the manifest").toMatch(
      /import\s*\{[^}]*\bLEATHER_TEXTURES\b[^}]*\}\s*from\s*["']\.\.\/src\/lib\/craft\/textures\/leather(?:\.ts)?["']/
    );
    expect(leatherGenerator, "leather generator imports the pure renderer").toMatch(
      /import\s*\{[^}]*\brenderLeatherTexture\b[^}]*\}\s*from\s*["']\.\.\/src\/lib\/craft\/textures\/leather-render(?:\.ts)?["']/
    );
    expect(leatherGenerator, "leather generator delegates to the shared texture encoder").toMatch(
      /import\s*\{[^}]*\bgenerateTextures\b[^}]*\}\s*from\s*["']\.\/lib\/generate-textures\.mjs["']/
    );
    expect(leatherGenerator, "leather generator passes the pure renderer").toMatch(
      /render\s*:\s*renderLeatherTexture\b/
    );
    expect(leatherGenerator, "leather generator does not encode pixels itself").not.toMatch(
      /from\s+["']sharp["']/
    );
    expect(leatherGenerator, "leather generator does not write each spec filename itself").not.toContain(
      "spec.fileName"
    );
    expect(textureGenerator, "shared texture encoder uses sharp to encode textures").toMatch(
      /from\s+["']sharp["']/
    );
    expect(textureGenerator, "shared texture encoder renders each manifest spec").toContain(
      "render(spec)"
    );
    expect(textureGenerator, "shared texture encoder writes each spec filename").toContain(
      "spec.fileName"
    );
    expect(textureGenerator, "shared texture encoder reads texture dimensions").toContain(
      "spec.recipe.width"
    );
    expect(textureGenerator, "shared texture encoder encodes WebP assets").toContain(".webp(");
    expect(leatherGenerator, "leather generator does not import the shared RNG directly").not.toMatch(
      /from\s+["'][^"']*\/rng(?:\.ts)?["']/
    );
    for (const fn of [
      "createRng",
      "hash2",
      "valueNoise",
      "fbm",
      "worley",
      "stampCrease",
      "renderLeather"
    ]) {
      expect(leatherGenerator, `leather generator has no local ${fn} definition`).not.toMatch(
        new RegExp(`\\b(?:function|const|let|var)\\s+${fn}\\b`)
      );
    }
    expect(leatherGenerator, "leather generator has no local tile seed list").not.toContain(
      "TILE_SEEDS"
    );
    for (const recipeValue of [
      "9.2",
      "3.85",
      "13.6",
      "5.1",
      "0xe9",
      "0xcd",
      "0xa0",
      "0xa2",
      "0x69",
      "0x3f",
      "#a2693f",
      "#e9cda0",
      "leather-card.webp",
      "leather-tile-"
    ]) {
      expect(
        leatherGenerator,
        `leather generator does not hardcode recipe value ${recipeValue}`
      ).not.toContain(recipeValue);
    }
    expect(leatherGenerator, "leather generator does not hardcode texture dimensions").not.toMatch(
      /\b(?:width|height)\s*:\s*(?:896|448)\b/
    );

    expect(embroideryStitches, "generated stitches export icon stitch data").toMatch(
      /export\s+const\s+ICON_STITCHES\b/
    );
    expect(embroideryStitches, "generated stitches export label stitch data").toMatch(
      /export\s+const\s+LABEL_STITCHES\b/
    );
    expect(embroideryStitches, "generated stitches use shared embroidery types").toMatch(
      /from\s+["']\.\/craft\/embroidery\/types(?:\.ts)?["']/
    );
    expect(embroideryStitches, "generated stitches do not redeclare the tone type").not.toMatch(
      /export\s+type\s+EmbroideryTone\s*=/
    );
    expect(embroideryStitches, "generated stitches do not redeclare the stitches type").not.toMatch(
      /export\s+type\s+EmbroideryStitches\s*=/
    );
    expect(embroideryStitches, "generated stitches re-export the tone type").toMatch(
      /export\s+(?:type\s+)?\{[^}]*\bEmbroideryTone\b/
    );
    expect(embroideryStitches, "generated stitches re-export the stitches type").toMatch(
      /export\s+(?:type\s+)?\{[^}]*\bEmbroideryStitches\b/
    );

    const usedTones = new Set<string>();
    for (const name of contactNames) {
      const iconStitches = ICON_STITCHES[name];
      expect(iconStitches, `${name} icon stitches exist`).toBeDefined();
      expect(iconStitches.width, `${name} icon thread width`).toBeGreaterThan(0.5);
      expect(iconStitches.tones.length, `${name} icon sheen tones`).toBeGreaterThanOrEqual(2);
      let iconStitchCount = 0;
      for (const tone of iconStitches.tones) {
        expect(threadPalette, `${name} icon tone comes from shared palette`).toContain(tone.color);
        usedTones.add(tone.color);
        expect(tone.d, `${name} icon stitch path data`).toMatch(/^M/);
        iconStitchCount += tone.d.match(/M/g)?.length ?? 0;
      }
      expect(iconStitchCount, `${name} individual icon stitches`).toBeGreaterThan(80);

      const labelStitches = LABEL_STITCHES[name];
      expect(labelStitches, `${name} label stitches exist`).toBeDefined();
      expect(labelStitches.width, `${name} label thread width`).toBeGreaterThan(0.3);
      expect(labelStitches.tones.length, `${name} label sheen tones`).toBeGreaterThanOrEqual(2);
      let labelStitchCount = 0;
      for (const tone of labelStitches.tones) {
        expect(threadPalette, `${name} label tone comes from shared palette`).toContain(tone.color);
        usedTones.add(tone.color);
        expect(tone.d, `${name} label stitch path data`).toMatch(/^M/);
        labelStitchCount += tone.d.match(/M/g)?.length ?? 0;
      }
      expect(labelStitchCount, `${name} individual label stitches`).toBeGreaterThan(80);
    }
    expect(usedTones.size, "sheen palette is used across the card").toBeGreaterThanOrEqual(4);

    expect(exists("public/leather-card.webp"), "public/leather-card.webp exists").toBe(true);
    let textureBytes = exists("public/leather-card.webp") ? statSync(resolve(root, "public/leather-card.webp")).size : Infinity;
    expect(textureBytes, "card leather texture budget").toBeLessThan(180_000);
    for (let seed = 2; seed <= 7; seed++) {
      const file = `public/leather-tile-${seed}.webp`;
      expect(exists(file), `${file} exists`).toBe(true);
      const size = exists(file) ? statSync(resolve(root, file)).size : Infinity;
      expect(size, `${file} budget`).toBeLessThan(35_000);
      textureBytes += size;
    }
    expect(textureBytes, "total contact leather texture budget").toBeLessThan(340_000);
    expect(exists("public/leather-pore.webp"), "old shared pore texture removed").toBe(false);
    for (let pore = 1; pore <= 7; pore++) {
      expect(exists(`public/leather-pore-${pore}.png`), `old pore ${pore} PNG removed`).toBe(false);
    }

    expect(surfacesCss, "src/styles/surfaces.css exists").not.toBe("");
    const leatherPieceRule = cssRule(surfacesCss, ".leather-piece");
    const leatherPieceBeforeRule = cssRule(surfacesCss, ".leather-piece::before");
    const leatherCardRule = cssRule(surfacesCss, ".leather-piece--card");
    const leatherTileRule = cssRule(surfacesCss, ".leather-piece--tile");
    expect(leatherPieceRule, "surfaces.css defines .leather-piece").not.toBe("");
    expect(leatherPieceBeforeRule, "surfaces.css defines .leather-piece::before").not.toBe("");
    expect(leatherCardRule, "surfaces.css defines .leather-piece--card").not.toBe("");
    expect(leatherTileRule, "surfaces.css defines .leather-piece--tile").not.toBe("");

    expect(leatherPieceRule, "shared leather surface stays relative").toMatch(/position:\s*relative/);
    expect(leatherPieceRule, "shared leather surface isolates stacking").toMatch(/isolation:\s*isolate/);
    expect(leatherPieceRule, "shared leather surface reads the base colour token").toMatch(
      /background-color:\s*var\(--leather-base\)/
    );
    expect(leatherPieceRule, "shared leather surface reads the texture token").toMatch(
      /background-image:\s*var\(--leather-texture,\s*none\)/
    );
    expect(leatherPieceRule, "shared leather surface keeps cover sizing").toMatch(
      /background-size:\s*cover/
    );
    expect(leatherPieceRule, "shared leather surface reads the position token").toMatch(
      /background-position:\s*var\(--leather-pos,\s*50%\s+50%\)/
    );
    expect(leatherPieceRule, "shared leather surface keeps no-repeat").toMatch(
      /background-repeat:\s*no-repeat/
    );
    expect(leatherPieceRule, "shared leather surface clears borders").toMatch(/border:\s*0/);
    expect(leatherPieceRule, "shared leather surface reads the radius token").toMatch(
      /border-radius:\s*var\(--leather-radius,\s*0\.55rem\)/
    );
    expect(leatherPieceRule, "shared leather surface reads the shadow token").toMatch(
      /box-shadow:\s*var\(--leather-shadow\)/
    );

    expect(leatherPieceBeforeRule, "sheen overlay is positioned").toMatch(/position:\s*absolute/);
    expect(leatherPieceBeforeRule, "sheen overlay fills its host").toMatch(/inset:\s*0/);
    expect(leatherPieceBeforeRule, "sheen overlay sits at z-index 2").toMatch(/z-index:\s*2/);
    expect(leatherPieceBeforeRule, "sheen overlay inherits radius").toMatch(/border-radius:\s*inherit/);
    expect(leatherPieceBeforeRule, "sheen overlay reads the sheen token").toMatch(
      /background-image:\s*var\(--leather-sheen,\s*none\)/
    );
    expect(leatherPieceBeforeRule, "sheen overlay reads the inset token").toMatch(
      /box-shadow:\s*var\(--leather-sheen-inset,\s*none\)/
    );
    expect(leatherPieceBeforeRule, "sheen overlay ignores pointer events").toMatch(
      /pointer-events:\s*none/
    );

    expect(leatherCardRule, "card sets its rim token").toContain("--rim: #c89558");
    expect(leatherCardRule, "card sets its natural tan base").toContain("--leather-base: #e9cda0");
    expect(leatherCardRule, "card keeps its hand-cut radius").toContain(
      "--leather-radius: 0.58rem 0.48rem 0.54rem 0.62rem / 0.5rem 0.58rem 0.62rem 0.52rem"
    );
    expect(leatherCardRule, "card defines its shadow token").toContain("--leather-shadow:");
    expect(leatherCardRule, "card keeps its top-left inset bevel").toContain(
      "rgba(255, 250, 235, 0.4)"
    );
    expect(leatherCardRule, "card shadow uses the rim colour").toContain(
      "color-mix(in srgb, var(--rim) 70%, #4d3018)"
    );
    expect(leatherCardRule, "card keeps its inset warm occlusion").toContain(
      "rgba(82, 47, 17, 0.17)"
    );
    expect(leatherCardRule, "card keeps its contact shadow").toContain(
      "rgba(52, 33, 14, 0.22)"
    );
    expect(leatherCardRule, "card defines its sheen token").toContain("--leather-sheen:");
    expect(leatherCardRule, "card keeps its radial sheen").toContain(
      "radial-gradient(ellipse 68% 56% at 22% 16%, rgba(255, 247, 224, 0.22), rgba(255, 247, 224, 0) 60%)"
    );
    expect(leatherCardRule, "card keeps its diagonal sheen").toContain(
      "linear-gradient(126deg, rgba(255, 247, 224, 0.11) 0%, rgba(255, 247, 224, 0) 34%, rgba(44, 24, 8, 0.06) 64%, rgba(36, 19, 6, 0.2) 100%)"
    );
    expect(leatherCardRule, "card defines its sheen inset token").toContain(
      "--leather-sheen-inset:"
    );
    expect(leatherCardRule, "card keeps its inset sheen shadow").toContain(
      "rgba(82, 46, 16, 0.14)"
    );
    expect(leatherCardRule, "card keeps its inset sheen highlight").toContain(
      "rgba(255, 250, 234, 0.26)"
    );

    expect(leatherTileRule, "tile sets the natural tan leather dye").toContain("--patch: #a2693f");
    expect(leatherTileRule, "tile sets a darker leather rim").toContain("--rim: #70492a");
    expect(leatherTileRule, "tile derives its base from the patch token").toContain(
      "--leather-base: var(--patch)"
    );
    expect(leatherTileRule, "tile reads its per-link radius").toContain(
      "--leather-radius: var(--tile-radius, 0.55rem)"
    );
    expect(leatherTileRule, "tile defines its shadow token").toContain("--leather-shadow:");
    expect(leatherTileRule, "tiles cast tight contact shadows").toContain(
      "0 1px 1px rgba(24, 12, 4, 0.45)"
    );
    expect(leatherTileRule, "tile keeps its top-left inset bevel").toContain(
      "rgba(255, 236, 202, 0.3)"
    );
    expect(leatherTileRule, "tile shadow uses the rim colour").toContain(
      "color-mix(in srgb, var(--rim) 55%, #3e2513)"
    );
    expect(leatherTileRule, "tile keeps its soft contact shadow").toContain(
      "rgba(45, 26, 10, 0.24)"
    );
    expect(leatherTileRule, "tile defines its sheen token").toContain("--leather-sheen:");
    expect(leatherTileRule, "tile keeps its radial sheen").toContain(
      "radial-gradient(ellipse 72% 58% at 22% 16%, rgba(255, 241, 212, 0.24), rgba(255, 241, 212, 0) 56%)"
    );
    expect(leatherTileRule, "tile keeps its diagonal sheen").toContain(
      "linear-gradient(130deg, rgba(255, 240, 208, 0.12) 0%, rgba(255, 240, 208, 0.02) 30%, rgba(32, 16, 5, 0.05) 58%, rgba(22, 11, 3, 0.28) 100%)"
    );
    expect(leatherTileRule, "tile defines its sheen inset token").toContain(
      "--leather-sheen-inset:"
    );
    expect(leatherTileRule, "tile keeps its inset sheen shadow").toContain(
      "rgba(30, 15, 5, 0.24)"
    );
    expect(leatherTileRule, "tile keeps its inset sheen highlight").toContain(
      "rgba(255, 242, 214, 0.2)"
    );

    expect(surfacesCss, "shared surfaces do not own layout transforms").not.toMatch(
      /transform:\s*rotate/
    );
    expect(surfacesCss, "inline leather grain layers are removed").not.toContain("--grain");
    expect(surfacesCss, "inline leather mottle layers are removed").not.toContain("--mottle");
    expect(surfacesCss, "inline leather crease layers are removed").not.toContain("--creases");
    expect(surfacesCss, "inline leather sheen layers are removed").not.toContain("--sheen");
    expect(surfacesCss, "contact tiles do not use brand-associated colours").not.toMatch(
      /#356594|#9c9c9c|#6d3fb0|#8fc3ee|#8a9a63|#dd7f96/i
    );

    const homeCardRule = cssRule(homeCss, ".home-contact-card");
    const homeLinksRule = cssRule(homeCss, ".home-contact-links a");
    const homeTileListRule = cssRule(homeCss, ".home-contact-links li");
    expect(homeCardRule, "home.css defines .home-contact-card layout").not.toBe("");
    expect(homeLinksRule, "home.css defines .home-contact-links a layout").not.toBe("");
    expect(homeLinksRule, "home card links keep flex layout").toMatch(/display:\s*flex/);
    expect(homeLinksRule, "home card links stack vertically").toMatch(/flex-direction:\s*column/);
    expect(homeLinksRule, "home card links keep their minimum height").toMatch(
      /min-height:\s*5rem/
    );
    expect(homeLinksRule, "home card links keep the tile tilt transform").toMatch(
      /transform:\s*rotate\(var\(--tile-tilt/
    );
    expect(homeCardRule, "home contact card keeps its width").toMatch(
      /width:\s*min\(100%,\s*34rem\)/
    );
    expect(homeCardRule, "home contact card keeps its padding").toMatch(/padding:/);
    expect(homeCardRule, "home contact card keeps its ink colour").toMatch(/color:\s*#211d15/);
    expect(homeCardRule, "home contact card keeps its hand-placed rotation").toMatch(
      /transform:\s*rotate\(-1\.5deg\)/
    );

    expect(homeCss, "home.css has no card sheen pseudo-element").not.toMatch(
      /\.home-contact-card::before/
    );
    expect(homeCss, "home.css has no tile sheen pseudo-element").not.toMatch(
      /\.home-contact-links a::before/
    );
    for (const property of [
      "background-image",
      "background-size",
      "background-color",
      "border-radius",
      "box-shadow"
    ]) {
      expect(homeCardRule, `home.css contact card does not duplicate ${property}`).not.toMatch(
        new RegExp(`\\b${property}\\s*:`)
      );
      expect(homeLinksRule, `home.css contact link does not duplicate ${property}`).not.toMatch(
        new RegExp(`\\b${property}\\s*:`)
      );
    }
    expect(homeCardRule, "home.css contact card has no leather texture fallback").not.toContain(
      "--leather-texture"
    );
    expect(homeCss, "home.css does not declare the leather texture token").not.toContain(
      "--leather-texture"
    );
    expect(homeTileListRule, "contact list item has no patch token").not.toContain("--patch");
    expect(homeTileListRule, "contact list item has no rim token").not.toContain("--rim");
    expect(homeCss, "home.css does not declare the tile patch token").not.toMatch(/--patch\s*:/);
    expect(homeCss, "home.css does not declare the tile rim token").not.toMatch(/--rim\s*:/);
    expect(homeCss, "home.css keeps tile hover movement").toMatch(
      /\.home-contact-links a:hover\s*\{[^}]*filter:\s*brightness/s
    );
    expect(homeCss, "home.css keeps tile hover tilt movement").toMatch(
      /\.home-contact-links a:hover\s*\{[^}]*transform:\s*rotate\(var\(--tile-tilt,\s*0deg\)\)\s*translateY\(-0\.03rem\)/s
    );
    expect(homeCss, "home.css keeps tile focus outline").toMatch(
      /\.home-contact-links a:focus-visible\s*\{[^}]*outline:\s*2px solid #211d15[^}]*outline-offset:\s*2px/s
    );
    expect(homeCss, "inline leather grain layers are removed").not.toContain("--grain");
    expect(homeCss).not.toContain("--mottle");
    expect(homeCss).not.toContain("--creases");
    expect(homeCss).not.toContain("--sheen");
    expect(homeCss).toMatch(/\.home-contact-card-title\s*\{[^}]*z-index:\s*3/s);
    expect(homeCss).toMatch(/\.home-contact-label\s*\{[^}]*z-index:\s*3/s);
    expect(homeCss).toMatch(/\.home-contact-label\s*\{[^}]*width:\s*5\.95rem/s);
    expect(homeCss, "labels are not flat collection text").not.toContain("--label");
    expect(homeCss, "label colour does not vary per tile").not.toMatch(
      /\.home-contact-label\s*\{[^}]*\bcolor:/s
    );
    expect(homeCss, "contact tiles do not use brand-associated colours").not.toMatch(
      /#356594|#9c9c9c|#6d3fb0|#8fc3ee|#8a9a63|#dd7f96/i
    );

    expect(stitchBorder, "src/components/StitchBorder.astro exists").not.toBe("");
    expect(
      stitchBorder,
      "StitchBorder imports STITCH_BORDER_LAYERS from the stitching library"
    ).toMatch(
      /import\s*\{[^}]*\bSTITCH_BORDER_LAYERS\b[^}]*\}\s*from\s*["']\.\.\/lib\/craft\/stitching(?:\/layers)?(?:\.ts)?["']/
    );
    expect(stitchBorder, "StitchBorder maps over the shared layer descriptors").toContain(
      "STITCH_BORDER_LAYERS.map"
    );
    expect(stitchBorder, "StitchBorder tags each path with its layer id").toContain(
      "data-stitch-layer"
    );
    expect(stitchBorder, "StitchBorder keeps the home-contact-stitch class").toContain(
      "home-contact-stitch"
    );
    expect(stitchBorder, "StitchBorder adds the shared stitch-border class").toContain(
      "stitch-border"
    );
    for (const attr of ["data-stitch", "data-inset", "data-seed"]) {
      expect(stitchBorder, `StitchBorder keeps ${attr}`).toMatch(new RegExp(`\\b${attr}\\b`));
    }
    expect(stitchBorder, "StitchBorder is decorative").toContain('aria-hidden="true"');
    expect(stitchBorder, "StitchBorder is not focusable").toContain('focusable="false"');
    expect(stitchBorder, "StitchBorder derives its filter id from the seed").toContain(
      "stitch-soft-${seed}"
    );
    expect(stitchBorder, "StitchBorder keeps the soft blur filter").toContain("<feGaussianBlur");
    expect(stitchBorder, "StitchBorder keeps the blur deviation").toContain('stdDeviation="0.6"');
    expect(stitchBorder, "StitchBorder conditions the filter on the layer descriptor").toContain(
      "layer.filter"
    );
    expect(stitchBorder, "StitchBorder references the soft filter id").toContain("url(#${softId})");
    expect(stitchBorder, "StitchBorder applies the descriptor transform").toContain(
      "layer.transform"
    );
    expect(stitchBorder, "StitchBorder does not hardcode the shadow transform").not.toContain(
      "translate(0.25 0.75)"
    );
    expect(stitchBorder, "StitchBorder does not hardcode the highlight transform").not.toContain(
      "translate(-0.25 -0.35)"
    );
    for (const layerClass of [
      "stitch-dimples",
      "stitch-pucker-dark",
      "stitch-pucker-light",
      "stitch-shadow",
      "stitch-holes",
      "stitch-base",
      "stitch-speckles",
      "stitch-highlight"
    ]) {
      expect(stitchBorder, `StitchBorder does not hardcode ${layerClass}`).not.toContain(layerClass);
    }

    expect(stitchingTypes, "src/lib/craft/stitching/types.ts exists").not.toBe("");
    for (const typeName of ["StitchLayerId", "StitchPaths", "StitchBorderOptions"]) {
      expect(stitchingTypes, `stitching types export ${typeName}`).toMatch(
        new RegExp(`export\\s+type\\s+${typeName}\\b`)
      );
    }
    expect(stitchingLayers, "src/lib/craft/stitching/layers.ts exists").not.toBe("");
    expect(stitchingLayers, "stitching layers export STITCH_BORDER_LAYERS").toMatch(
      /export\s+const\s+STITCH_BORDER_LAYERS\b/
    );
    expect(stitchingBorder, "src/lib/craft/stitching/border.ts exists").not.toBe("");
    expect(stitchingBorder, "stitch border builder exports buildStitchBorderPaths").toMatch(
      /export\s+function\s+buildStitchBorderPaths\b/
    );
    expect(stitchingBorder, "stitch border builder uses the shared RNG").toMatch(
      /import\s*\{[^}]*\bcreateRng\b[^}]*\}\s*from\s*["']\.\.\/\.\.\/rng(?:\.ts)?["']/
    );
    expect(stitchingBorder, "stitch border builder seeds the shared RNG per host seed").toMatch(
      /seed\s*\*\s*7919\s*\+\s*17/
    );
    expect(stitchingBorder, "stitch border builder defaults thread width").toMatch(
      /threadWidth\s*=\s*1\.6/
    );
    expect(stitchingBorder, "stitch border builder defaults dash").toMatch(/\bdash\s*=\s*5\b/);
    expect(stitchingBorder, "stitch border builder defaults gap").toMatch(/\bgap\s*=\s*4\b/);
    expect(stitchingBorder, "stitch border builder guards small widths and heights").toMatch(
      /<\s*24/
    );
    expect(stitchingBorder, "stitch border builder guards thin insets").toMatch(/<\s*10/);
    expect(stitchingBorder, "stitch border builder guards short perimeters").toMatch(/<\s*40/);
    expect(stitchingBorder, "stitch border builder is pure and does not touch the DOM").not.toMatch(
      /\b(?:document|window)\b/
    );
    expect(stitchingIndex, "src/lib/craft/stitching/index.ts exists").not.toBe("");
    for (const moduleName of ["types", "layers", "border"]) {
      expect(stitchingIndex, `stitching index re-exports ./${moduleName}`).toMatch(
        new RegExp(`from\\s+["']\\./${moduleName}(?:\\.ts)?["']`)
      );
    }

    expect(
      contactScript,
      "contact-card script imports buildStitchBorderPaths from the stitching library"
    ).toMatch(
      /import\s*\{[^}]*\bbuildStitchBorderPaths\b[^}]*\}\s*from\s*["']\.\.\/lib\/craft\/stitching(?:\.ts)?["']/
    );
    expect(contactScript, "contact-card script writes paths by data-stitch-layer").toContain(
      "[data-stitch-layer]"
    );
    expect(contactScript, "contact-card script has no local createRng").not.toMatch(
      /function\s+createRng\b/
    );

    expect(stitchingCss, "src/styles/stitching.css exists").not.toBe("");
    const stitchBorderRule = cssRule(stitchingCss, ".stitch-border");
    const stitchPathRule = cssRule(stitchingCss, ".stitch-border path");
    expect(stitchBorderRule, "stitching.css defines .stitch-border").not.toBe("");
    expect(stitchPathRule, "stitching.css defines .stitch-border path").not.toBe("");

    expect(stitchBorderRule, "stitch border sets the shared thread token").toContain(
      "--thread: color-mix(in srgb, var(--patch, #8a6f4d) 45%, #59422c)"
    );
    expect(stitchBorderRule, "stitch border sets the shared thread hole token").toContain(
      "--thread-hole: color-mix(in srgb, var(--thread) 35%, #1e0f05)"
    );
    expect(stitchBorderRule, "stitch border sets the shared thread shadow token").toContain(
      "--thread-shadow: color-mix(in srgb, var(--thread) 55%, #2a1608)"
    );
    expect(stitchBorderRule, "stitch border sets the shared thread light token").toContain(
      "--thread-light: color-mix(in srgb, var(--thread) 50%, #fff3da)"
    );
    expect(stitchBorderRule, "stitch border is positioned over its host").toMatch(
      /position:\s*absolute/
    );
    expect(stitchBorderRule, "stitch border fills its host").toMatch(/inset:\s*0/);
    expect(stitchBorderRule, "stitch border sits at z-index 4").toMatch(/z-index:\s*4/);
    expect(stitchBorderRule, "stitch border takes full width").toMatch(/width:\s*100%/);
    expect(stitchBorderRule, "stitch border takes full height").toMatch(/height:\s*100%/);
    expect(stitchBorderRule, "stitch border keeps overflow visible").toMatch(/overflow:\s*visible/);
    expect(stitchBorderRule, "stitch border ignores pointer events").toMatch(
      /pointer-events:\s*none/
    );

    expect(stitchPathRule, "stitch paths have no fill").toMatch(/fill:\s*none/);
    expect(stitchPathRule, "stitch paths have round caps").toMatch(/stroke-linecap:\s*round/);
    expect(stitchPathRule, "stitch paths have round joins").toMatch(/stroke-linejoin:\s*round/);

    const stitchLayerRules: Array<{
      selector: string;
      stroke: string;
      width: string;
      opacity?: string;
    }> = [
      {
        selector: ".stitch-border .stitch-dimples",
        stroke: "var(--thread-hole)",
        width: "2.4",
        opacity: "0.20"
      },
      {
        selector: ".stitch-border .stitch-pucker-dark",
        stroke: "var(--thread-hole)",
        width: "1.4",
        opacity: "0.08"
      },
      {
        selector: ".stitch-border .stitch-pucker-light",
        stroke: "var(--thread-light)",
        width: "1.4",
        opacity: "0.09"
      },
      {
        selector: ".stitch-border .stitch-shadow",
        stroke: "var(--thread-shadow)",
        width: "1.8",
        opacity: "0.38"
      },
      {
        selector: ".stitch-border .stitch-holes",
        stroke: "var(--thread-hole)",
        width: "1.2",
        opacity: "0.62"
      },
      {
        selector: ".stitch-border .stitch-base",
        stroke: "var(--thread)",
        width: "1.6"
      },
      {
        selector: ".stitch-border .stitch-speckles",
        stroke: "color-mix(in srgb, #fff5df 68%, var(--thread))",
        width: "0.5",
        opacity: "0.55"
      },
      {
        selector: ".stitch-border .stitch-highlight",
        stroke: "var(--thread-light)",
        width: "0.55",
        opacity: "0.62"
      }
    ];
    for (const layer of stitchLayerRules) {
      const rule = cssRule(stitchingCss, layer.selector);
      expect(rule, `stitching.css defines ${layer.selector}`).not.toBe("");
      expect(
        cssHasDeclaration(rule, "stroke", layer.stroke),
        `${layer.selector} keeps its stroke`
      ).toBe(true);
      expect(
        cssHasDeclaration(rule, "stroke-width", layer.width),
        `${layer.selector} keeps its stroke width`
      ).toBe(true);
      if (layer.opacity !== undefined) {
        expect(
          cssHasDeclaration(rule, "opacity", layer.opacity),
          `${layer.selector} keeps its opacity`
        ).toBe(true);
      }
    }

    expect(homeCss, "home.css no longer owns stitch layer rules").not.toMatch(
      /\.home-contact-stitch\s+\.stitch-/
    );
    expect(homeCss, "home.css no longer owns the stitch path rule").not.toContain(
      ".home-contact-stitch path"
    );
    expect(homeCss, "home.css no longer owns the stitch base token block").not.toMatch(
      /^\s*\.home-contact-stitch\s*\{/m
    );
    expect(homeCss, "home.css no longer declares the moved thread hole token").not.toMatch(
      /--thread-hole\s*:/
    );
    expect(homeCss, "home.css no longer declares the moved thread shadow token").not.toMatch(
      /--thread-shadow\s*:/
    );
    expect(homeCss, "home.css no longer declares the moved thread light token").not.toMatch(
      /--thread-light\s*:/
    );
    const cardStitchOverride = cssRule(homeCss, ".home-contact-card > .home-contact-stitch");
    expect(cardStitchOverride, "home.css keeps the card stitch thread override").not.toBe("");
    expect(cardStitchOverride, "card stitch thread override keeps the exact mix").toContain(
      "--thread: color-mix(in srgb, #e9cda0 35%, #5c3f23)"
    );

    const surfacesImportIndex = baseLayout.indexOf('import "../styles/surfaces.css"');
    const stitchingImportIndex = baseLayout.indexOf('import "../styles/stitching.css"');
    const homeImportIndex = baseLayout.indexOf('import "../styles/home.css"');
    expect(surfacesImportIndex, "BaseLayout imports surfaces.css").toBeGreaterThanOrEqual(0);
    expect(stitchingImportIndex, "BaseLayout imports stitching.css").toBeGreaterThanOrEqual(0);
    expect(homeImportIndex, "BaseLayout imports home.css").toBeGreaterThanOrEqual(0);
    expect(
      surfacesImportIndex,
      "surfaces.css is imported before home.css so home layout overrides it"
    ).toBeLessThan(homeImportIndex);
    expect(
      stitchingImportIndex,
      "stitching.css is imported before home.css so home layout overrides it"
    ).toBeLessThan(homeImportIndex);
  });

  it("WEB-HOME-006: defines dark contact-card tokens and text, focus and thread overrides for both theme selectors", () => {
    const surfacesCss = read("src/styles/surfaces.css");
    const homeCss = read("src/styles/home.css");
    const normalizeRule = (rule: string) => rule.replace(/\s+/g, " ").trim();
    const cssValue = (rule: string, property: string) =>
      rule.match(new RegExp(`${property}\\s*:\\s*([^;]+);`))?.[1].replace(/\s+/g, " ").trim() ?? "";

    const darkCard = cssRule(surfacesCss, ':root[data-theme="dark"] .leather-piece--card');
    const noJsCard = cssRule(surfacesCss, ":root:not([data-theme]) .leather-piece--card");
    const darkTile = cssRule(surfacesCss, ':root[data-theme="dark"] .leather-piece--tile');
    const noJsTile = cssRule(surfacesCss, ":root:not([data-theme]) .leather-piece--tile");
    expect(darkCard, "surfaces.css defines dark card tokens").not.toBe("");
    expect(darkTile, "surfaces.css defines dark tile tokens").not.toBe("");
    expect(noJsCard, "surfaces.css defines no-JS dark card tokens").not.toBe("");
    expect(noJsTile, "surfaces.css defines no-JS dark tile tokens").not.toBe("");
    expect(normalizeRule(noJsCard), "no-JS dark card declarations match data-theme dark").toBe(normalizeRule(darkCard));
    expect(normalizeRule(noJsTile), "no-JS dark tile declarations match data-theme dark").toBe(normalizeRule(darkTile));

    const systemDarkSurfacesStart = surfacesCss.indexOf("@media (prefers-color-scheme: dark)");
    expect(systemDarkSurfacesStart, "surfaces.css defines a system dark media block").toBeGreaterThanOrEqual(0);
    const systemDarkSurfaces = surfacesCss.slice(systemDarkSurfacesStart);
    expect(systemDarkSurfaces).toMatch(/:root:not\(\[data-theme\]\) \.leather-piece--card\s*\{/);
    expect(systemDarkSurfaces).toMatch(/:root:not\(\[data-theme\]\) \.leather-piece--tile\s*\{/);

    expect(cssValue(darkCard, "--rim")).toBe("#9a6f43");
    expect(cssValue(darkCard, "--leather-base")).toBe("#3d3226");
    expect(cssValue(darkCard, "--leather-shadow")).toBe(
      "inset 1px 1px 0 rgba(255, 232, 199, 0.16), inset -2px -2px 2px rgba(0, 0, 0, 0.55), inset 0 0 0 1.5px color-mix(in srgb, var(--rim) 58%, #24160c), inset 0 0 0 3px color-mix(in srgb, var(--rim) 42%, #5e4326), inset 0 0 28px rgba(0, 0, 0, 0.3), 1px 2px 0 color-mix(in srgb, var(--rim) 40%, #1c1109), 2px 4px 0 color-mix(in srgb, var(--rim) 26%, #120b06), 2px 5px 3px rgba(0, 0, 0, 0.5), 0 10px 18px rgba(0, 0, 0, 0.32), 0 22px 38px rgba(0, 0, 0, 0.28)"
    );
    const cardSheen = cssValue(darkCard, "--leather-sheen");
    expect(cardSheen).toBe(
      "radial-gradient(ellipse 68% 56% at 22% 16%, rgba(255, 232, 194, 0.1), rgba(255, 232, 194, 0) 58%), linear-gradient(126deg, rgba(255, 232, 194, 0.06) 0%, rgba(255, 232, 194, 0) 32%, rgba(0, 0, 0, 0.14) 62%, rgba(0, 0, 0, 0.32) 100%), linear-gradient(rgba(18, 11, 7, 0.8), rgba(18, 11, 7, 0.8))"
    );
    expect(cardSheen.endsWith("linear-gradient(rgba(18, 11, 7, 0.8), rgba(18, 11, 7, 0.8))"), "card tint is last in sheen").toBe(true);
    expect(cssValue(darkCard, "--leather-sheen-inset")).toBe(
      "inset 0 0 24px rgba(0, 0, 0, 0.28), inset 1px 1px 0 rgba(255, 232, 199, 0.12)"
    );

    expect(cssValue(darkTile, "--patch")).toBe("#4c311d");
    expect(cssValue(darkTile, "--rim")).toBe("#8b6239");
    expect(cssValue(darkTile, "--leather-shadow")).toBe(
      "inset 1px 1px 0 rgba(255, 232, 199, 0.15), inset -2px -2px 2px rgba(0, 0, 0, 0.55), inset 0 0 0 1.5px color-mix(in srgb, var(--rim) 58%, #22150b), inset 0 0 0 3px color-mix(in srgb, var(--rim) 42%, #5a3f25), inset 0 0 18px rgba(0, 0, 0, 0.32), 0.5px 1px 0 rgba(0, 0, 0, 0.35), 1px 2px 0 color-mix(in srgb, var(--rim) 40%, #1d120a), 2px 3px 0 color-mix(in srgb, var(--rim) 26%, #120b06), 2px 4px 2px rgba(0, 0, 0, 0.5), 0 1px 1px rgba(0, 0, 0, 0.55), 0 7px 12px rgba(0, 0, 0, 0.35)"
    );
    const tileSheen = cssValue(darkTile, "--leather-sheen");
    expect(tileSheen).toBe(
      "radial-gradient(ellipse 72% 58% at 22% 16%, rgba(255, 230, 190, 0.13), rgba(255, 230, 190, 0) 56%), linear-gradient(130deg, rgba(255, 230, 190, 0.07) 0%, rgba(255, 230, 190, 0.01) 30%, rgba(0, 0, 0, 0.12) 58%, rgba(0, 0, 0, 0.36) 100%), linear-gradient(rgba(18, 11, 7, 0.6), rgba(18, 11, 7, 0.6))"
    );
    expect(tileSheen.endsWith("linear-gradient(rgba(18, 11, 7, 0.6), rgba(18, 11, 7, 0.6))"), "tile tint is last in sheen").toBe(true);
    expect(cssValue(darkTile, "--leather-sheen-inset")).toBe(
      "inset 0 0 16px rgba(0, 0, 0, 0.32), inset 1px 1px 0 rgba(255, 232, 199, 0.14)"
    );

    const mirroredHomeSelectors = [
      ".home-contact-card",
      ".home-contact-card-title",
      ".home-contact-links a:hover",
      ".home-contact-links a:focus-visible",
      ".home-contact-card > .home-contact-stitch",
      ".home-contact-links a > .home-contact-stitch"
    ];
    for (const selector of mirroredHomeSelectors) {
      const dark = cssRule(homeCss, `:root[data-theme="dark"] ${selector}`);
      const fallback = cssRule(homeCss, `:root:not([data-theme]) ${selector}`);
      expect(dark, `home.css defines dark ${selector}`).not.toBe("");
      expect(fallback, `home.css defines no-JS dark ${selector}`).not.toBe("");
      expect(normalizeRule(fallback), `${selector} no-JS mirrors dark rule`).toBe(normalizeRule(dark));
    }
    const systemDarkHomeStart = homeCss.indexOf("@media (prefers-color-scheme: dark)");
    expect(systemDarkHomeStart, "home.css defines a system dark media block").toBeGreaterThanOrEqual(0);
    const systemDarkHome = homeCss.slice(systemDarkHomeStart);
    for (const selector of [
      ".home-contact-card",
      ".home-contact-card-title",
      ".home-contact-links a:hover",
      ".home-contact-links a:focus-visible",
      ".home-contact-card > .home-contact-stitch",
      ".home-contact-links a > .home-contact-stitch"
    ]) {
      expect(systemDarkHome, `system dark block contains ${selector}`).toMatch(
        new RegExp(`:root:not\\(\\[data-theme\\]\\) ${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{`)
      );
    }
    const squashedHome = normalizeRule(homeCss);
    expect(squashedHome).toContain(
      ':root[data-theme="dark"] .home-contact-links a, :root[data-theme="dark"] .home-contact-links a:hover { color: #f3efe6; }'
    );
    expect(squashedHome).toContain(
      ":root:not([data-theme]) .home-contact-links a, :root:not([data-theme]) .home-contact-links a:hover { color: #f3efe6; }"
    );
    expect(cssRule(homeCss, ':root[data-theme="dark"] .home-contact-card')).toContain("color: #f3efe6");
    const darkTitle = cssRule(homeCss, ':root[data-theme="dark"] .home-contact-card-title');
    expect(darkTitle).toContain("color: #e6c893");
    expect(darkTitle).toContain("text-shadow: 0 1px 0 rgba(0, 0, 0, 0.55)");
    const darkFocus = cssRule(homeCss, ':root[data-theme="dark"] .home-contact-links a:focus-visible');
    expect(darkFocus).toContain("outline: 2px solid #f3efe6");
    expect(darkFocus).toContain("outline-offset: 2px");
    expect(cssRule(homeCss, ':root[data-theme="dark"] .home-contact-card > .home-contact-stitch')).toContain(
      "--thread: color-mix(in srgb, #f0d7a8 65%, #7d5630)"
    );
    expect(cssRule(homeCss, ':root[data-theme="dark"] .home-contact-links a > .home-contact-stitch')).toContain(
      "--thread: color-mix(in srgb, #e9cda0 58%, #6b4526)"
    );
  });
});
